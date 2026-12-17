/**
 * 公式プロフィール: the hospital, school or organiser behind a place claims its profile page and is verified.
 *
 *   GET    /claims?placeId=          -> {official: {orgName, website, message, siteVerified, since} | null, mine: claim | null}
 *   GET    /claims/verified          -> [placeId, ...]  (for the ✓ on the map's cards)
 *   GET    /claims/mine              -> [claim, ...]                         (signed in)
 *   POST   /claims                   {placeId, orgName, role, website} -> claim with its code (signed in)
 *   POST   /claims/<id>/check        looks for the code on the website; found -> waits for staff
 *   POST   /claims/<id>/submit       can't edit the website: staff confirm it another way
 *   PUT    /claims/<id>              {message}  the official message (verified claims)
 *   DELETE /claims/<id>              withdraw the claim, or give up the verified profile
 *   GET    /claims/staff             -> claims waiting, and verified ones   (staff)
 *   POST   /claims/<id>/decide       {decision: approve|reject|revoke, note} (staff)
 *
 * Verification has two parts, and both matter. The code on the website shows the claimant controls that website.
 * It does not show that the website belongs to this place (anyone can own some website), so a person always
 * makes the final decision. Staff cannot decide their own claims.
 */

import { type Env, error, json } from "./http";
import { isStaff, signedInUser } from "./auth";
import { reservedName, usesBrand } from "./names";

const PLACE_ID = /^[a-z0-9][a-z0-9-]{0,63}$/;
const MAX_CLAIMS_PER_DAY = 5; // per account
const CHECK_WAIT = 10; // seconds between checks of the same claim
const MAX_PAGE_BYTES = 512 * 1024;
const LIMITS = { orgName: 80, role: 60, website: 200, message: 500, note: 300 };

type User = NonNullable<Awaited<ReturnType<typeof signedInUser>>>;

interface Row {
	id: number; place_id: string; owner_id: string; org_name: string; role: string; website: string; code: string;
	status: string; site_verified: number; last_checked_at: number; message: string; note: string;
	decided_at: number | null; created_at: number; updated_at: number;
}

export async function handleClaims(request: Request, env: Env, parts: string[], url: URL): Promise<Response> {
	const [, first, sub] = parts;
	const method = request.method;
	if (parts.length > 3) return error(404, "Not found");
	if (first === "verified" && !sub && method === "GET") {
		const { results } = await env.DB.prepare(`SELECT place_id FROM place_claims WHERE status = 'approved'`).all<{ place_id: string }>();
		return json(results.map((r) => r.place_id));
	}
	const user = await signedInUser(request, env);
	if (first === undefined && method === "GET") return forPlace(env, user, url.searchParams.get("placeId") ?? "");

	// Everything else needs an account
	if (!user) return error(401, "Please sign in", "login_required");
	if (first === undefined && method === "POST") return start(env, user, await body(request));
	if (first === "mine" && !sub && method === "GET") {
		const { results } = await env.DB.prepare(`SELECT * FROM place_claims WHERE owner_id = ?1 ORDER BY updated_at DESC`).bind(user.owner_id).all<Row>();
		return json(results.map(forClaimant));
	}
	if (first === "staff" && !sub && method === "GET") return isStaff(user) ? staffList(env, user) : error(403, "Staff only", "staff_only");

	const id = Number(first);
	if (!Number.isInteger(id) || id <= 0) return error(404, "Not found");
	if (sub === "decide" && method === "POST") return isStaff(user) ? decide(env, user, id, await body(request)) : error(403, "Staff only", "staff_only");

	const claim = await env.DB.prepare(`SELECT * FROM place_claims WHERE id = ?1 AND owner_id = ?2`).bind(id, user.owner_id).first<Row>();
	if (!claim) return error(404, "Not found", "claim_not_found");
	if (sub === "check" && method === "POST") return check(env, claim);
	if (sub === "submit" && method === "POST") return submit(env, claim);
	if (sub === undefined && method === "PUT") return setMessage(env, claim, await body(request));
	if (sub === undefined && method === "DELETE") return withdraw(env, claim);
	return error(405, "Method not allowed");
}

// ---------- Public ----------

async function forPlace(env: Env, user: User | null, placeId: string): Promise<Response> {
	if (!PLACE_ID.test(placeId)) return error(400, "Invalid placeId");
	const official = await env.DB.prepare(`SELECT * FROM place_claims WHERE place_id = ?1 AND status = 'approved'`).bind(placeId).first<Row>();
	const mine = user
		? await env.DB.prepare(`SELECT * FROM place_claims WHERE place_id = ?1 AND owner_id = ?2`).bind(placeId, user.owner_id).first<Row>()
		: null;
	return json({
		official: official && {
			orgName: official.org_name, website: official.website, message: official.message,
			siteVerified: official.site_verified === 1, since: official.decided_at,
		},
		mine: mine && forClaimant(mine),
	});
}

// ---------- The claimant ----------

async function start(env: Env, user: User, input: Record<string, unknown> | null): Promise<Response> {
	if (!input) return error(400, "Body must be JSON");
	const placeId = input.placeId;
	if (typeof placeId !== "string" || !PLACE_ID.test(placeId)) return error(400, "Invalid placeId");
	const orgName = text(input.orgName, LIMITS.orgName), role = text(input.role, LIMITS.role);
	if (!orgName) return error(400, "Invalid orgName", "bad_orgName");
	if (usesBrand(orgName) && !isStaff(user)) return reservedName();
	if (!role) return error(400, "Invalid role", "bad_role");
	const website = cleanWebsite(input.website);
	if (!website) return error(400, "Invalid website", "bad_website");

	const old = await env.DB.prepare(`SELECT * FROM place_claims WHERE place_id = ?1 AND owner_id = ?2`).bind(placeId, user.owner_id).first<Row>();
	if (old && (old.status === "review" || old.status === "approved")) return error(409, "Already claimed by you", "claim_exists");
	const recent = await env.DB.prepare(`SELECT COUNT(*) AS n FROM place_claims WHERE owner_id = ?1 AND updated_at > unixepoch() - 86400 AND place_id <> ?2`)
		.bind(user.owner_id, placeId).first<{ n: number }>();
	if ((recent?.n ?? 0) >= MAX_CLAIMS_PER_DAY) return error(429, "Too many claims today", "too_many_claims");

	// Starting again (after a mistake, or a rejection) always gives a new code
	const row = await env.DB.prepare(
		`INSERT INTO place_claims (place_id, owner_id, org_name, role, website, code, created_at, updated_at)
		 VALUES (?1, ?2, ?3, ?4, ?5, ?6, unixepoch(), unixepoch())
		 ON CONFLICT (place_id, owner_id) DO UPDATE SET org_name = excluded.org_name, role = excluded.role, website = excluded.website,
		   code = excluded.code, status = 'code', site_verified = 0, last_checked_at = 0, message = '', note = '',
		   decided_by = NULL, decided_at = NULL, updated_at = excluded.updated_at
		 RETURNING *`,
	).bind(placeId, user.owner_id, orgName, role, website, newCode()).first<Row>();
	return json(forClaimant(row!), 201);
}

/** Looks for the code on the claimant's website. Found: the claim goes to staff with "website confirmed". */
async function check(env: Env, claim: Row): Promise<Response> {
	if (claim.site_verified || (claim.status !== "code" && claim.status !== "review")) return error(409, "Nothing to check", "claim_state");
	// Takes the turn and checks the wait in one statement, so quick repeats can't all get through
	const turn = await env.DB.prepare(`UPDATE place_claims SET last_checked_at = unixepoch() WHERE id = ?1 AND last_checked_at <= unixepoch() - ?2`)
		.bind(claim.id, CHECK_WAIT).run();
	if (!turn.meta.changes) return error(429, "Please wait a moment", "check_wait");
	if (!(await codeOnSite(claim.website, claim.code))) return error(422, "Code not found on the website", "code_not_found");
	const row = await env.DB.prepare(
		`UPDATE place_claims SET site_verified = 1, status = 'review', updated_at = unixepoch()
		 WHERE id = ?1 AND code = ?2 AND status IN ('code', 'review') RETURNING *`,
	).bind(claim.id, claim.code).first<Row>();
	return row ? json(forClaimant(row)) : error(409, "The claim changed", "claim_state");
}

/** Sends the claim to staff without the website check (for places that can't edit their website). */
async function submit(env: Env, claim: Row): Promise<Response> {
	const row = await env.DB.prepare(`UPDATE place_claims SET status = 'review', updated_at = unixepoch() WHERE id = ?1 AND status = 'code' RETURNING *`)
		.bind(claim.id).first<Row>();
	return row ? json(forClaimant(row)) : error(409, "Already sent", "claim_state");
}

async function setMessage(env: Env, claim: Row, input: Record<string, unknown> | null): Promise<Response> {
	const message = typeof input?.message === "string" ? input.message.trim() : null;
	if (message === null || message.length > LIMITS.message) return error(400, "Invalid message", "bad_message");
	const row = await env.DB.prepare(`UPDATE place_claims SET message = ?2, updated_at = unixepoch() WHERE id = ?1 AND status = 'approved' RETURNING *`)
		.bind(claim.id, message).first<Row>();
	return row ? json(forClaimant(row)) : error(409, "Not verified", "claim_state");
}

async function withdraw(env: Env, claim: Row): Promise<Response> {
	await env.DB.batch([
		env.DB.prepare(`DELETE FROM review_replies WHERE claim_id = ?1`).bind(claim.id),
		env.DB.prepare(`DELETE FROM place_claims WHERE id = ?1`).bind(claim.id),
	]);
	return json({ deleted: true });
}

// ---------- Staff ----------

async function staffList(env: Env, user: User): Promise<Response> {
	const { results } = await env.DB.prepare(
		`SELECT c.*, u.username, u.nickname FROM place_claims c LEFT JOIN users u ON u.owner_id = c.owner_id
		 WHERE c.status IN ('review', 'approved') ORDER BY c.status = 'review' DESC, c.updated_at LIMIT 200`,
	).all<Row & { username: string | null; nickname: string | null }>();
	return json(results.map((r) => ({ ...forClaimant(r), username: r.username, nickname: r.nickname, own: r.owner_id === user.owner_id })));
}

async function decide(env: Env, staff: User, id: number, input: Record<string, unknown> | null): Promise<Response> {
	const step = { approve: ["review", "approved"], reject: ["review", "rejected"], revoke: ["approved", "revoked"] }[String(input?.decision)];
	if (!step) return error(400, "Invalid decision");
	const [from, to] = step;
	const note = typeof input?.note === "string" ? input.note.trim().slice(0, LIMITS.note) : "";
	if (to !== "approved" && !note) return error(400, "A reason is required", "bad_note");
	const claim = await env.DB.prepare(`SELECT * FROM place_claims WHERE id = ?1`).bind(id).first<Row>();
	if (!claim) return error(404, "Not found", "claim_not_found");
	if (claim.owner_id === staff.owner_id) return error(403, "Staff can't decide their own claim", "own_claim");
	if (to === "approved" && (await env.DB.prepare(`SELECT 1 FROM place_claims WHERE place_id = ?1 AND status = 'approved'`).bind(claim.place_id).first())) {
		return error(409, "This place already has a verified owner", "already_verified");
	}
	// code: the claim must still be the one staff looked at (the claimant may have started again meanwhile)
	const r = await env.DB.prepare(
		`UPDATE place_claims SET status = ?3, note = ?4, decided_by = ?5, decided_at = unixepoch(), updated_at = unixepoch()
		 WHERE id = ?1 AND status = ?2 AND code = ?6`,
	).bind(id, from, to, note, staff.owner_id, claim.code).run();
	if (!r.meta.changes) return error(409, "Already decided", "claim_state");
	// The place can't review itself
	if (to === "approved") await env.DB.prepare(`UPDATE reviews SET hidden = 1 WHERE place_id = ?1 AND owner_id = ?2`).bind(claim.place_id, claim.owner_id).run();
	return json({ status: to });
}

// ---------- Helpers ----------

/** The verified claim this account holds for a place, if any (used by reviews.ts). */
export async function verifiedClaim(env: Env, placeId: string, ownerId: string): Promise<{ id: number } | null> {
	return env.DB.prepare(`SELECT id FROM place_claims WHERE place_id = ?1 AND owner_id = ?2 AND status = 'approved'`).bind(placeId, ownerId).first<{ id: number }>();
}

/** What the claimant (and staff) see. */
function forClaimant(r: Row) {
	return {
		id: r.id, placeId: r.place_id, orgName: r.org_name, role: r.role, website: r.website, code: r.code, status: r.status,
		siteVerified: r.site_verified === 1, message: r.message, note: r.note, createdAt: r.created_at, updatedAt: r.updated_at, decidedAt: r.decided_at,
	};
}

function text(v: unknown, max: number): string | null {
	const s = typeof v === "string" ? v.trim() : "";
	return s && s.length <= max ? s : null;
}

/** An https address on a public domain name, without query or fragment; else null. */
function cleanWebsite(v: unknown): string | null {
	if (typeof v !== "string" || v.length > LIMITS.website) return null;
	let u: URL;
	try { u = new URL(v.trim()); } catch { return null; }
	return publicSite(u) ? u.origin + u.pathname : null;
}

function publicSite(u: URL): boolean {
	return u.protocol === "https:" && !u.port && !u.username && !u.password &&
		/^([a-z0-9-]+\.)+[a-z][a-z0-9-]+$/.test(u.hostname) && !/\.(localhost|local|internal|test|invalid|example)$/.test(u.hostname);
}

/** "ML-" and 24 hex digits. */
function newCode(): string {
	return "ML-" + [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** The code is in /.well-known/manolink.txt (the whole file), or in a <meta name="manolink-verification"> tag on the page. */
async function codeOnSite(website: string, code: string): Promise<boolean> {
	const file = await fetchText(new URL("/.well-known/manolink.txt", website));
	if (file !== null && file.replace(/^\uFEFF/, "").trim() === code) return true;
	const page = await fetchText(new URL(website));
	if (page === null) return false;
	// Not inside comments, scripts or text boxes, where a visitor's own words could end up
	const html = page.replace(/<!--[\s\S]*?-->|<(script|style|textarea|template|noscript)\b[\s\S]*?<\/\1\s*>/gi, "");
	return (html.match(/<meta\b[^>]*>/gi) ?? []).some((tag) =>
		/\bname\s*=\s*["']?manolink-verification["'\s/>]/i.test(tag) && new RegExp(`\\bcontent\\s*=\\s*["']?${code}["'\\s/>]`).test(tag));
}

/** Reads a public page (at most MAX_PAGE_BYTES). Follows redirects only within the same site (with or without www.). */
async function fetchText(start: URL): Promise<string | null> {
	const site = (u: URL) => u.hostname.replace(/^www\./, "");
	let url = start;
	try {
		for (let hop = 0; hop < 4; hop++) {
			const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(8000), headers: { "User-Agent": "ManoLink-Verification" } });
			const to = res.status >= 300 && res.status < 400 ? res.headers.get("Location") : null;
			if (to) {
				await res.body?.cancel();
				url = new URL(to, url);
				if (!publicSite(url) || site(url) !== site(start)) return null;
				continue;
			}
			if (!res.ok || !res.body) { await res.body?.cancel(); return null; }
			const reader = res.body.getReader();
			const decoder = new TextDecoder();
			let out = "", size = 0;
			while (size < MAX_PAGE_BYTES) {
				const { done, value } = await reader.read();
				if (done) return out + decoder.decode();
				size += value.byteLength;
				out += decoder.decode(value, { stream: true });
			}
			await reader.cancel();
			return out;
		}
	} catch { /* unreachable, too slow, or not a valid address */ }
	return null;
}

async function body(request: Request): Promise<Record<string, unknown> | null> {
	try {
		const v = await request.json();
		return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
	} catch {
		return null;
	}
}
