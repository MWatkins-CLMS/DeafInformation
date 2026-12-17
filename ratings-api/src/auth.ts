/**
 * Accounts for the website: sign up, sign in, sign out, and delete your account.
 * A user name (letters, numbers, _) and a password. Nickname is what others see. An email address is optional,
 * only for warnings about sign-ins (mail.ts), and is used once its owner has opened the link sent to it.
 *
 *   GET    /auth/options                                           -> {email: can an address be added?, checkKey: for the bot check, or null}
 *   POST   /auth/signup  {username, password, nickname, deviceId?, email?, check?} -> {token, user, emailSent?}
 *   POST   /auth/login   {username, password, unlock?}             -> {token, user}
 *   POST   /auth/logout  (Authorization: Bearer <token>)           -> {ok: true}
 *   GET    /auth/me      (Authorization: Bearer <token>)           -> {user, email: {address, pending}}
 *   DELETE /auth/me      {password} (Authorization: Bearer <token>) -> {deleted: true}
 *   PUT    /auth/password {password, newPassword} (signed in)      -> {ok: true}, and signs out everywhere else
 *   PUT    /auth/email   {email, password} (signed in)             -> {address, pending}, and a link is sent to it
 *   DELETE /auth/email   {password} (signed in)                    -> {address: null, pending: null}
 *   POST   /auth/confirm-email {token}                             -> {ok: true}
 *
 * user is {username, nickname} (and staff: true, admin: true for ManoLink staff and admins, see staff.ts). Send the token as "Authorization: Bearer <token>" on every request;
 * ratings and forum requests then act as the account (see resolveOwner), whatever deviceId they carry.
 *
 * Passwords are stored as PBKDF2-SHA256 hashes with a random salt. Session tokens are random and only
 * their SHA-256 hash is stored. MAX_FAILED_LOGINS wrong passwords for a user name within FAILED_LOGIN_WINDOW
 * seconds block sign-in for that name for BLOCK_SECONDS. The owner is told by email, with a link ("unlock") that
 * lets them sign in with their password during the block, so nobody can lock them out by guessing wrong on purpose.
 * Names that don't exist are blocked the same way, so the answers don't reveal which names exist.
 */

import { type Env, DEVICE_ID, error, json } from "./http";
import { staffTodo } from "./reports";
import { reservedName, soundsOfficial } from "./names";
import { mailReady, reserveMail, sendBlocked, sendConfirm, sendPasswordChanged } from "./mail";
import { checkKey, passedCheck, reserveSignup } from "./signup-guard";

const USERNAME = /^[A-Za-z0-9_]{3,20}$/;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 128;
const NICKNAME_MAX = 30;
const ITERATIONS = 100_000; // the most PBKDF2 iterations Workers allow
const SESSION_SECONDS = 30 * 24 * 3600; // stay signed in for 30 days
const MAX_FAILED_LOGINS = 5;
const FAILED_LOGIN_WINDOW = 15 * 60;
const BLOCK_SECONDS = 15 * 60;
const EMAIL_LINK_SECONDS = 24 * 3600;
const EMAIL = /^[^\s@<>()",;:\\]{1,64}@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/;
const EMAIL_MAX = 254;

/** Each role can do everything the one before it can (see staff.ts). */
export type Role = "user" | "staff" | "admin";

interface UserRow {
	id: number;
	username: string;
	nickname: string;
	password_hash: string;
	salt: string;
	iterations: number;
	owner_id: string;
	role: Role;
	email: string | null;
	email_pending: string | null;
}

export async function handleAuth(request: Request, env: Env, ctx: ExecutionContext, parts: string[]): Promise<Response> {
	const [, action] = parts;
	const method = request.method;
	if (parts.length !== 2) return error(404, "Not found");
	if (action === "options" && method === "GET") return json({ email: mailReady(env), checkKey: checkKey(env) });
	if (action === "signup" && method === "POST") return signup(env, request, await body(request));
	if (action === "password" && method === "PUT") return changePassword(env, ctx, request);
	if (action === "login" && method === "POST") return login(env, ctx, await body(request));
	if (action === "email" && (method === "PUT" || method === "DELETE")) return changeEmail(env, ctx, request);
	if (action === "confirm-email" && method === "POST") return confirmEmail(env, await body(request));
	if (action === "logout" && method === "POST") return logout(env, request);
	if (action === "me" && method === "GET") {
		const s = await session(request, env);
		if (!s.user) return unauthorized("session_expired");
		// Staff also get how many reports and claims are waiting
		return json({ user: { ...publicUser(s.user), ...(isStaff(s.user) ? { todo: await staffTodo(env) } : {}) }, email: emailOf(s.user) });
	}
	if (action === "me" && method === "DELETE") return deleteAccount(env, ctx, request);
	return error(405, "Method not allowed");
}

/**
 * For ratings and forum requests: works out whose request this is.
 * Signed in -> returns a copy of the request with deviceId (query and JSON body) replaced by the account's ID.
 * A bad or expired token -> 401. No token but a deviceId that belongs to an account -> 401 (sign in first).
 * Otherwise the request is returned unchanged (anonymous, as the app uses it).
 */
export async function resolveOwner(request: Request, env: Env, url: URL): Promise<Request | Response> {
	const hasBody = request.method === "POST" || request.method === "PUT";
	let input: Record<string, unknown> | null = null;
	let raw: string | null = null;
	if (hasBody) {
		raw = await request.text();
		try {
			const parsed = JSON.parse(raw);
			if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) input = parsed;
		} catch { /* the handler reports bad JSON */ }
	}

	const s = await session(request, env);
	if (s.tokenSent && !s.user) return unauthorized("session_expired");

	if (s.user) {
		const owned = new URL(url);
		owned.searchParams.set("deviceId", s.user.owner_id);
		if (input) {
			input.deviceId = s.user.owner_id;
			raw = JSON.stringify(input);
		}
		return new Request(owned, { method: request.method, headers: request.headers, body: hasBody ? raw : undefined });
	}

	const sent = [url.searchParams.get("deviceId"), input?.deviceId].filter((d): d is string => typeof d === "string" && DEVICE_ID.test(d));
	for (const d of sent) {
		const taken = await env.DB.prepare(`SELECT 1 FROM users WHERE owner_id = ?1`).bind(d.toLowerCase()).first();
		if (taken) return unauthorized("login_required");
	}
	return hasBody ? new Request(url, { method: request.method, headers: request.headers, body: raw }) : request;
}

// ---------- Actions ----------

async function signup(env: Env, request: Request, input: Record<string, unknown> | null): Promise<Response> {
	if (!input) return error(400, "Body must be JSON");
	const { username, password } = input;
	const nickname = typeof input.nickname === "string" ? input.nickname.trim() : "";
	if (typeof username !== "string" || !USERNAME.test(username)) return error(400, "Invalid username", "bad_username");
	if (typeof password !== "string" || password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) return error(400, "Invalid password", "bad_password");
	if (!nickname || nickname.length > NICKNAME_MAX) return error(400, "Invalid nickname", "bad_nickname");
	const email = typeof input.email === "string" ? input.email.trim() : "";
	if (email && !validEmail(email)) return error(400, "Invalid email", "bad_email");
	// Nobody is staff yet when signing up: staff accounts start with an ordinary name
	if (soundsOfficial(username) || soundsOfficial(nickname)) return reservedName();

	if (await env.DB.prepare(`SELECT 1 FROM users WHERE username = ?1`).bind(username).first()) {
		return error(409, "That username is taken", "username_taken");
	}

	// Last, as a check token works only once: someone who mistyped something above can just correct it
	if (!(await passedCheck(env, request, input.check))) return error(403, "The bot check failed", "check_failed");
	const undo = await reserveSignup(env, request);
	if (!undo) return error(429, "Too many new accounts", "too_many_signups");

	// Keep this browser's anonymous ID, so what it already rated and posted moves into the account.
	// (Not if another account already uses it.)
	let ownerId = typeof input.deviceId === "string" && DEVICE_ID.test(input.deviceId) ? input.deviceId.toLowerCase() : crypto.randomUUID();
	if (await env.DB.prepare(`SELECT 1 FROM users WHERE owner_id = ?1`).bind(ownerId).first()) ownerId = crypto.randomUUID();

	const salt = randomBytes(16);
	const hash = await hashPassword(password, salt, ITERATIONS);
	let row: UserRow | null;
	try {
		row = await env.DB.prepare(
			`INSERT INTO users (username, nickname, password_hash, salt, iterations, owner_id, created_at)
			 VALUES (?1, ?2, ?3, ?4, ?5, ?6, unixepoch())
			 RETURNING *`,
		)
			.bind(username, nickname, b64(hash), b64(salt), ITERATIONS, ownerId)
			.first<UserRow>();
	} catch (e) {
		await undo();
		if (String(e).includes("UNIQUE")) return error(409, "That username is taken", "username_taken"); // two sign-ups at once
		throw e;
	}
	const emailSent = email && mailReady(env) ? { emailSent: (await startEmail(env, row!, email)) === "sent" } : {};
	return json({ token: await newSession(env, row!.id), user: publicUser(row!), ...emailSent }, 201);
}

async function login(env: Env, ctx: ExecutionContext, input: Record<string, unknown> | null): Promise<Response> {
	if (!input) return error(400, "Body must be JSON");
	const { username, password } = input;
	if (typeof username !== "string" || typeof password !== "string" || !USERNAME.test(username) || password.length > PASSWORD_MAX) {
		return error(401, "Wrong username or password", "bad_login");
	}

	const user = await env.DB.prepare(`SELECT * FROM users WHERE username = ?1`).bind(username).first<UserRow>();
	const result = (await tryUnlock(env, user, password, input.unlock)) ?? (await tryPassword(env, ctx, username, user, password));
	if (result === "blocked") return blocked();
	if (!user || result !== "ok") return error(401, "Wrong username or password", "bad_login");

	await env.DB.prepare(`DELETE FROM sessions WHERE expires_at < unixepoch()`).run();
	return json({ token: await newSession(env, user.id), user: publicUser(user) });
}

/** Signs out every other device too, in case someone else knew the old password. */
async function changePassword(env: Env, ctx: ExecutionContext, request: Request): Promise<Response> {
	const s = await session(request, env);
	if (!s.user) return unauthorized("session_expired");
	const user = s.user;
	const input = await body(request);
	const next = input?.newPassword;
	if (typeof next !== "string" || next.length < PASSWORD_MIN || next.length > PASSWORD_MAX) return error(400, "Invalid password", "bad_password");
	if (typeof input?.password !== "string" || input.password.length > PASSWORD_MAX) return error(401, "Wrong password", "wrong_password");
	const result = await tryPassword(env, ctx, user.username, user, input.password);
	if (result !== "ok") return result === "blocked" ? blocked() : error(401, "Wrong password", "wrong_password");
	if (next === input.password) return error(400, "The new password is the same", "same_password");

	const salt = randomBytes(16);
	const hash = await hashPassword(next, salt, ITERATIONS);
	await env.DB.batch([
		env.DB.prepare(`UPDATE users SET password_hash = ?2, salt = ?3, iterations = ?4 WHERE id = ?1`).bind(user.id, b64(hash), b64(salt), ITERATIONS),
		env.DB.prepare(`DELETE FROM sessions WHERE user_id = ?1 AND token_hash <> ?2`).bind(user.id, await sha256(bearer(request)!)),
	]);
	const { email } = user;
	if (email && mailReady(env)) {
		ctx.waitUntil((async () => {
			if (await reserveMail(env, "password", email)) await sendPasswordChanged(env, email, user.username);
		})().catch((e) => console.error("password email error", e)));
	}
	return json({ ok: true });
}

async function logout(env: Env, request: Request): Promise<Response> {
	const token = bearer(request);
	if (token) await env.DB.prepare(`DELETE FROM sessions WHERE token_hash = ?1`).bind(await sha256(token)).run();
	return json({ ok: true });
}

/** Deletes the account and signs it out everywhere. Posts stay (under the nickname), no longer linked to anyone.
 * Verified profiles (claims) and their replies are removed. */
async function deleteAccount(env: Env, ctx: ExecutionContext, request: Request): Promise<Response> {
	const s = await session(request, env);
	if (!s.user) return unauthorized("session_expired");
	const input = await body(request);
	if (typeof input?.password !== "string" || input.password.length > PASSWORD_MAX) return error(401, "Wrong password", "bad_password");
	const result = await tryPassword(env, ctx, s.user.username, s.user, input.password);
	if (result !== "ok") return result === "blocked" ? blocked() : error(401, "Wrong password", "bad_password");
	await env.DB.batch([
		env.DB.prepare(`DELETE FROM email_tokens WHERE user_id = ?1`).bind(s.user.id),
		env.DB.prepare(`DELETE FROM review_replies WHERE claim_id IN (SELECT id FROM place_claims WHERE owner_id = ?1)`).bind(s.user.owner_id),
		env.DB.prepare(`DELETE FROM place_claims WHERE owner_id = ?1`).bind(s.user.owner_id),
		env.DB.prepare(`DELETE FROM sessions WHERE user_id = ?1`).bind(s.user.id),
		env.DB.prepare(`DELETE FROM users WHERE id = ?1`).bind(s.user.id),
	]);
	return json({ deleted: true });
}

// ---------- Wrong passwords ----------

/**
 * Checks a password and counts the wrong ones. The try is counted before the password is checked, so sending many
 * guesses at the same moment doesn't give more than MAX_FAILED_LOGINS of them. A right password clears the count.
 */
async function tryPassword(env: Env, ctx: ExecutionContext, username: string, user: UserRow | null, password: string): Promise<"ok" | "wrong" | "blocked"> {
	const [added, count] = await env.DB.batch<{ n: number }>([
		env.DB.prepare(
			`INSERT INTO login_failures (username, at) SELECT ?1, unixepoch()
			  WHERE NOT EXISTS (SELECT 1 FROM login_blocks WHERE username = ?1 AND until > unixepoch())
			    AND (SELECT COUNT(*) FROM login_failures WHERE username = ?1 AND at > unixepoch() - ?2) < ?3`,
		).bind(username, FAILED_LOGIN_WINDOW, MAX_FAILED_LOGINS),
		env.DB.prepare(`SELECT COUNT(*) AS n FROM login_failures WHERE username = ?1 AND at > unixepoch() - ?2`).bind(username, FAILED_LOGIN_WINDOW),
	]);
	if (added.meta.changes === 0) return "blocked";

	// Hash even when the user doesn't exist, so the response time doesn't reveal which names exist.
	if (await checkPassword(password, user)) {
		await clearFailures(env, username);
		return "ok";
	}
	if (count.results[0].n < MAX_FAILED_LOGINS) return "wrong";

	await env.DB.batch([
		env.DB.prepare(`INSERT OR REPLACE INTO login_blocks (username, until) VALUES (?1, unixepoch() + ?2)`).bind(username, BLOCK_SECONDS),
		env.DB.prepare(`DELETE FROM login_failures WHERE username = ?1 OR at < unixepoch() - 86400`).bind(username),
		env.DB.prepare(`DELETE FROM login_blocks WHERE until < unixepoch()`),
	]);
	// After answering, so that the response time doesn't reveal who has an email address.
	ctx.waitUntil(warnOwner(env, user).catch((e) => console.error("warning email error", e)));
	return "blocked";
}

const clearFailures = (env: Env, username: string) =>
	env.DB.batch([
		env.DB.prepare(`DELETE FROM login_failures WHERE username = ?1`).bind(username),
		env.DB.prepare(`DELETE FROM login_blocks WHERE username = ?1`).bind(username),
	]);

const blocked = () => error(429, "Too many wrong passwords. Try again later.", "too_many_attempts");

/**
 * Signing in with the link from the warning email: works during a block. The password is still needed, and each link
 * allows MAX_FAILED_LOGINS wrong ones. Null when there is no usable link; the usual check applies then.
 */
async function tryUnlock(env: Env, user: UserRow | null, password: string, unlock: unknown): Promise<"ok" | "wrong" | null> {
	if (!user || typeof unlock !== "string" || !unlock) return null;
	const hash = await sha256(unlock);
	const link = await env.DB.prepare(
		`UPDATE email_tokens SET tries = tries + 1
		  WHERE token_hash = ?1 AND user_id = ?2 AND kind = 'unlock' AND tries < ?3 AND expires_at > unixepoch() RETURNING tries`,
	)
		.bind(hash, user.id, MAX_FAILED_LOGINS)
		.first();
	if (!link) return null;
	if (!(await checkPassword(password, user))) return "wrong";
	// The link stays usable until it expires: someone may block the name again, and only a few emails go out per day.
	await env.DB.prepare(`UPDATE email_tokens SET tries = tries - 1 WHERE token_hash = ?1`).bind(hash).run();
	await clearFailures(env, user.username);
	return "ok";
}

async function warnOwner(env: Env, user: UserRow | null): Promise<void> {
	if (!user?.email || !mailReady(env) || !(await reserveMail(env, "unlock", user.email))) return;
	await sendBlocked(env, user.email, user.username, await newEmailToken(env, user.id, "unlock", user.email), BLOCK_SECONDS / 60);
}

// ---------- Email address ----------

const validEmail = (email: string): boolean => email.length <= EMAIL_MAX && EMAIL.test(email);
const emailOf = (u: UserRow) => ({ address: u.email, pending: u.email_pending });

/** Adds, changes or removes the account's address. Asks for the password, as it decides who gets the warnings. */
async function changeEmail(env: Env, ctx: ExecutionContext, request: Request): Promise<Response> {
	const s = await session(request, env);
	if (!s.user) return unauthorized("session_expired");
	const input = await body(request);
	const email = typeof input?.email === "string" ? input.email.trim() : "";
	if (request.method === "PUT") {
		if (!mailReady(env)) return error(503, "Emails are off", "email_off");
		if (!validEmail(email)) return error(400, "Invalid email", "bad_email");
	}
	if (typeof input?.password !== "string" || input.password.length > PASSWORD_MAX) return error(401, "Wrong password", "wrong_password");
	const result = await tryPassword(env, ctx, s.user.username, s.user, input.password);
	if (result !== "ok") return result === "blocked" ? blocked() : error(401, "Wrong password", "wrong_password");

	if (request.method === "DELETE") {
		await env.DB.batch([
			env.DB.prepare(`UPDATE users SET email = NULL, email_pending = NULL WHERE id = ?1`).bind(s.user.id),
			env.DB.prepare(`DELETE FROM email_tokens WHERE user_id = ?1`).bind(s.user.id),
		]);
		return json({ address: null, pending: null });
	}
	const sent = await startEmail(env, s.user, email);
	if (sent === "limit") return error(429, "Too many emails today", "too_many_emails");
	if (sent === "failed") return error(502, "The email could not be sent", "email_failed");
	return json({ address: s.user.email, pending: email });
}

/** Sends the confirmation link. The address counts only once the link is opened; an older address stays until then. */
async function startEmail(env: Env, user: UserRow, email: string): Promise<"sent" | "limit" | "failed"> {
	if (!(await reserveMail(env, "confirm", email))) return "limit";
	await env.DB.batch([
		env.DB.prepare(`DELETE FROM email_tokens WHERE user_id = ?1 AND kind = 'confirm'`).bind(user.id),
		env.DB.prepare(`UPDATE users SET email_pending = ?2 WHERE id = ?1`).bind(user.id, email),
	]);
	if (await sendConfirm(env, email, user.username, await newEmailToken(env, user.id, "confirm", email))) return "sent";
	await env.DB.prepare(`UPDATE users SET email_pending = NULL WHERE id = ?1`).bind(user.id).run();
	return "failed";
}

async function confirmEmail(env: Env, input: Record<string, unknown> | null): Promise<Response> {
	const link = typeof input?.token === "string"
		? await env.DB.prepare(`DELETE FROM email_tokens WHERE token_hash = ?1 AND kind = 'confirm' AND expires_at > unixepoch() RETURNING user_id, email`)
			.bind(await sha256(input.token))
			.first<{ user_id: number; email: string }>()
		: null;
	if (!link) return error(404, "This link has expired", "bad_link");
	await env.DB.batch([
		// Links sent to an earlier address must stop working
		env.DB.prepare(`DELETE FROM email_tokens WHERE user_id = ?1 AND kind = 'unlock' AND email <> ?2`).bind(link.user_id, link.email),
		env.DB.prepare(`UPDATE users SET email = ?2, email_pending = NULL WHERE id = ?1`).bind(link.user_id, link.email),
	]);
	return json({ ok: true });
}

async function newEmailToken(env: Env, userId: number, kind: "confirm" | "unlock", email: string): Promise<string> {
	const token = b64url(randomBytes(32));
	await env.DB.batch([
		env.DB.prepare(`DELETE FROM email_tokens WHERE expires_at < unixepoch()`),
		env.DB.prepare(`INSERT INTO email_tokens (token_hash, user_id, kind, email, expires_at) VALUES (?1, ?2, ?3, ?4, unixepoch() + ?5)`)
			.bind(await sha256(token), userId, kind, email, EMAIL_LINK_SECONDS),
	]);
	return token;
}

// ---------- Sessions ----------

async function newSession(env: Env, userId: number): Promise<string> {
	const token = b64url(randomBytes(32));
	await env.DB.prepare(`INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?1, ?2, unixepoch(), unixepoch() + ?3)`)
		.bind(await sha256(token), userId, SESSION_SECONDS)
		.run();
	return token;
}

/** The signed-in account for this request, or null (used by events.ts, reviews.ts and claims.ts). */
export async function signedInUser(request: Request, env: Env): Promise<{ owner_id: string; nickname: string; role: Role } | null> {
	return (await session(request, env)).user;
}

/** Staff, and admins, who can do all that staff can. */
export const isStaff = (user: { role: Role }): boolean => user.role === "staff" || user.role === "admin";

/** The signed-in user for this request, if any. tokenSent tells a missing token from an invalid one. */
async function session(request: Request, env: Env): Promise<{ tokenSent: boolean; user: UserRow | null }> {
	const token = bearer(request);
	if (!token) return { tokenSent: false, user: null };
	const user = await env.DB.prepare(
		`SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?1 AND s.expires_at > unixepoch()`,
	)
		.bind(await sha256(token))
		.first<UserRow>();
	return { tokenSent: true, user };
}

function bearer(request: Request): string | null {
	const m = /^Bearer ([A-Za-z0-9_-]{20,100})$/.exec(request.headers.get("Authorization") ?? "");
	return m ? m[1] : null;
}

function unauthorized(code: "session_expired" | "login_required"): Response {
	return error(401, code === "session_expired" ? "Please sign in again" : "Please sign in", code);
}

function publicUser(u: UserRow) {
	return { username: u.username, nickname: u.nickname, ...(isStaff(u) ? { staff: true } : {}), ...(u.role === "admin" ? { admin: true } : {}) };
}

// ---------- Passwords and crypto ----------

const DUMMY_SALT = new Uint8Array(16);

async function checkPassword(password: string, user: UserRow | null): Promise<boolean> {
	const salt = user ? unb64(user.salt) : DUMMY_SALT;
	const hash = await hashPassword(password, salt, user?.iterations ?? ITERATIONS);
	if (!user) return false;
	const stored = unb64(user.password_hash);
	return stored.byteLength === hash.byteLength && crypto.subtle.timingSafeEqual(stored, hash);
}

async function hashPassword(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
	const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
	return new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256));
}

async function sha256(text: string): Promise<string> {
	const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
	return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function randomBytes(n: number): Uint8Array {
	return crypto.getRandomValues(new Uint8Array(n));
}

function b64(bytes: Uint8Array): string {
	return btoa(String.fromCharCode(...bytes));
}

function b64url(bytes: Uint8Array): string {
	return b64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function unb64(text: string): Uint8Array {
	return Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
}

async function body(request: Request): Promise<Record<string, unknown> | null> {
	try {
		const parsed = await request.json();
		return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null;
	} catch {
		return null;
	}
}
