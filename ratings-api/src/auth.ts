/**
 * Accounts for the website: sign up, sign in, sign out, and delete your account.
 * No email address: a user name (letters, numbers, _) and a password. Nickname is what others see.
 *
 *   POST   /auth/signup  {username, password, nickname, deviceId?} -> {token, user}
 *   POST   /auth/login   {username, password}                      -> {token, user}
 *   POST   /auth/logout  (Authorization: Bearer <token>)           -> {ok: true}
 *   GET    /auth/me      (Authorization: Bearer <token>)           -> {user}
 *   DELETE /auth/me      {password} (Authorization: Bearer <token>) -> {deleted: true}
 *
 * user is {username, nickname} (and staff: true, admin: true for ManoLink staff and admins, see staff.ts). Send the token as "Authorization: Bearer <token>" on every request;
 * ratings and forum requests then act as the account (see resolveOwner), whatever deviceId they carry.
 *
 * Passwords are stored as PBKDF2-SHA256 hashes with a random salt. Session tokens are random and only
 * their SHA-256 hash is stored. After MAX_FAILED_LOGINS wrong passwords for a user name in
 * FAILED_LOGIN_WINDOW seconds, sign-in for that name is refused until the window passes.
 */

import { type Env, DEVICE_ID, error, json } from "./http";
import { staffTodo } from "./reports";
import { reservedName, soundsOfficial } from "./names";

const USERNAME = /^[A-Za-z0-9_]{3,20}$/;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 128;
const NICKNAME_MAX = 30;
const ITERATIONS = 100_000; // the most PBKDF2 iterations Workers allow
const SESSION_SECONDS = 30 * 24 * 3600; // stay signed in for 30 days
const MAX_FAILED_LOGINS = 10;
const FAILED_LOGIN_WINDOW = 15 * 60;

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
}

export async function handleAuth(request: Request, env: Env, parts: string[]): Promise<Response> {
	const [, action] = parts;
	const method = request.method;
	if (parts.length !== 2) return error(404, "Not found");
	if (action === "signup" && method === "POST") return signup(env, await body(request));
	if (action === "login" && method === "POST") return login(env, await body(request));
	if (action === "logout" && method === "POST") return logout(env, request);
	if (action === "me" && method === "GET") {
		const s = await session(request, env);
		if (!s.user) return unauthorized("session_expired");
		// Staff also get how many reports and claims are waiting
		return json({ user: { ...publicUser(s.user), ...(isStaff(s.user) ? { todo: await staffTodo(env) } : {}) } });
	}
	if (action === "me" && method === "DELETE") return deleteAccount(env, request);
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

async function signup(env: Env, input: Record<string, unknown> | null): Promise<Response> {
	if (!input) return error(400, "Body must be JSON");
	const { username, password } = input;
	const nickname = typeof input.nickname === "string" ? input.nickname.trim() : "";
	if (typeof username !== "string" || !USERNAME.test(username)) return error(400, "Invalid username", "bad_username");
	if (typeof password !== "string" || password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) return error(400, "Invalid password", "bad_password");
	if (!nickname || nickname.length > NICKNAME_MAX) return error(400, "Invalid nickname", "bad_nickname");
	// Nobody is staff yet when signing up: staff accounts start with an ordinary name
	if (soundsOfficial(username) || soundsOfficial(nickname)) return reservedName();

	if (await env.DB.prepare(`SELECT 1 FROM users WHERE username = ?1`).bind(username).first()) {
		return error(409, "That username is taken", "username_taken");
	}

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
		if (String(e).includes("UNIQUE")) return error(409, "That username is taken", "username_taken"); // two sign-ups at once
		throw e;
	}
	return json({ token: await newSession(env, row!.id), user: publicUser(row!) }, 201);
}

async function login(env: Env, input: Record<string, unknown> | null): Promise<Response> {
	if (!input) return error(400, "Body must be JSON");
	const { username, password } = input;
	if (typeof username !== "string" || typeof password !== "string" || !USERNAME.test(username) || password.length > PASSWORD_MAX) {
		return error(401, "Wrong username or password", "bad_login");
	}

	const failures = await env.DB.prepare(`SELECT COUNT(*) AS n FROM login_failures WHERE username = ?1 AND at > unixepoch() - ?2`)
		.bind(username, FAILED_LOGIN_WINDOW)
		.first<{ n: number }>();
	if ((failures?.n ?? 0) >= MAX_FAILED_LOGINS) return error(429, "Too many failed sign-ins. Try again later.", "too_many_attempts");

	const user = await env.DB.prepare(`SELECT * FROM users WHERE username = ?1`).bind(username).first<UserRow>();
	// Hash even when the user doesn't exist, so the response time doesn't reveal which names exist.
	const ok = await checkPassword(password, user);
	if (!user || !ok) {
		await env.DB.batch([
			env.DB.prepare(`INSERT INTO login_failures (username, at) VALUES (?1, unixepoch())`).bind(username),
			env.DB.prepare(`DELETE FROM login_failures WHERE at < unixepoch() - 86400`),
		]);
		return error(401, "Wrong username or password", "bad_login");
	}

	await env.DB.batch([
		env.DB.prepare(`DELETE FROM login_failures WHERE username = ?1`).bind(username),
		env.DB.prepare(`DELETE FROM sessions WHERE expires_at < unixepoch()`),
	]);
	return json({ token: await newSession(env, user.id), user: publicUser(user) });
}

async function logout(env: Env, request: Request): Promise<Response> {
	const token = bearer(request);
	if (token) await env.DB.prepare(`DELETE FROM sessions WHERE token_hash = ?1`).bind(await sha256(token)).run();
	return json({ ok: true });
}

/** Deletes the account and signs it out everywhere. Posts stay (under the nickname), no longer linked to anyone.
 * Verified profiles (claims) and their replies are removed. */
async function deleteAccount(env: Env, request: Request): Promise<Response> {
	const s = await session(request, env);
	if (!s.user) return unauthorized("session_expired");
	const input = await body(request);
	if (typeof input?.password !== "string" || !(await checkPassword(input.password, s.user))) {
		return error(401, "Wrong password", "bad_password");
	}
	await env.DB.batch([
		env.DB.prepare(`DELETE FROM review_replies WHERE claim_id IN (SELECT id FROM place_claims WHERE owner_id = ?1)`).bind(s.user.owner_id),
		env.DB.prepare(`DELETE FROM place_claims WHERE owner_id = ?1`).bind(s.user.owner_id),
		env.DB.prepare(`DELETE FROM sessions WHERE user_id = ?1`).bind(s.user.id),
		env.DB.prepare(`DELETE FROM users WHERE id = ?1`).bind(s.user.id),
	]);
	return json({ deleted: true });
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
