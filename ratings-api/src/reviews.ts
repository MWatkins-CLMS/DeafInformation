/**
 * Written reviews (口コミ) for places on the website (hospitals, schools, events, work events).
 *
 *   GET    /reviews?placeId=&deviceId=        -> {summary: {count, average, scores: {key: avg}}, reviews: [...]}
 *   GET    /reviews/counts?placeIds=a,b,c      -> {placeId: count}   (for 保存したもの: new reviews since last look)
 *   PUT    /reviews/<placeId>                 -> write or replace your review (signed in only)
 *          {nickname?, stars 1-5, scores {key: 1-5}, pros, cons, visited "YYYY-MM"?}
 *   DELETE /reviews/<id>                      -> delete your own review (signed in only)
 *   POST   /reviews/<id>/report               -> {deviceId, reason}   hidden after REPORTS_TO_HIDE reports
 *
 * To lower the risk of defamation, a review must give both 良かった点 (pros) and 気になった点 (cons), each at
 * least MIN_TEXT characters; reviews come from signed-in accounts only (one per account per place); and
 * readers can report them. The website also asks reviewers to confirm the posting rules before sending.
 */

import { type Env, DEVICE_ID, error, json } from "./http";
import { signedInUser } from "./auth";

const PLACE_ID = /^[a-z0-9][a-z0-9-]{0,63}$/;
/** Deaf-access score keys used by the website for each kind of place (any of these may be given). */
const SCORE_KEYS = [
	"sign", "writing", "booking", "calling", "staff", // hospitals
	"support", "teachers", "peers", "equipment", "consult", // schools
	"interpreting", "clarity", "access", // events (with staff)
];
const MIN_TEXT = 10;
const MAX_TEXT = 1000;
const REPORTS_TO_HIDE = 3;
const MAX_REVIEWS_PER_DAY = 10; // per account

interface Row {
	id: number; place_id: string; owner_id: string; nickname: string; stars: number; scores: string;
	pros: string; cons: string; visited: string | null; created_at: number; updated_at: number;
}

export async function handleReviews(request: Request, env: Env, parts: string[], url: URL): Promise<Response> {
	const [, first, sub] = parts;
	const method = request.method;
	if (first === undefined && method === "GET") return list(env, url);
	if (first === "counts" && sub === undefined && method === "GET") return counts(env, url);
	if (first !== undefined && sub === undefined && method === "PUT") return write(request, env, decodeURIComponent(first));
	const id = Number(first);
	if (Number.isInteger(id) && id > 0) {
		if (sub === undefined && method === "DELETE") return remove(request, env, id);
		if (sub === "report" && method === "POST") return report(request, env, id);
	}
	return error(404, "Not found");
}

async function list(env: Env, url: URL): Promise<Response> {
	const placeId = url.searchParams.get("placeId") ?? "";
	if (!PLACE_ID.test(placeId)) return error(400, "Invalid placeId");
	const me = (url.searchParams.get("deviceId") ?? "").toLowerCase();
	const { results } = await env.DB.prepare(
		`SELECT * FROM reviews WHERE place_id = ?1 AND hidden = 0 ORDER BY updated_at DESC LIMIT 200`,
	).bind(placeId).all<Row>();
	const reviews = results.map((r) => ({
		id: r.id, nickname: r.nickname, stars: r.stars, scores: parseScores(r.scores), pros: r.pros, cons: r.cons,
		visited: r.visited, createdAt: r.created_at, updatedAt: r.updated_at, mine: !!me && r.owner_id === me,
	}));
	// Averages: overall, and each access score over the reviews that gave it
	const sums: Record<string, [number, number]> = {};
	for (const r of reviews) for (const [k, v] of Object.entries(r.scores)) { sums[k] ??= [0, 0]; sums[k][0] += v; sums[k][1]++; }
	const round = (n: number) => Math.round(n * 10) / 10;
	const summary = {
		count: reviews.length,
		average: reviews.length ? round(reviews.reduce((s, r) => s + r.stars, 0) / reviews.length) : 0,
		scores: Object.fromEntries(Object.entries(sums).map(([k, [s, n]]) => [k, { average: round(s / n), count: n }])),
	};
	return json({ summary, reviews });
}

async function counts(env: Env, url: URL): Promise<Response> {
	const ids = (url.searchParams.get("placeIds") ?? "").split(",").filter((id) => PLACE_ID.test(id)).slice(0, 100);
	if (!ids.length) return json({});
	const marks = ids.map((_, i) => `?${i + 1}`).join(",");
	const { results } = await env.DB.prepare(
		`SELECT place_id, COUNT(*) AS n FROM reviews WHERE hidden = 0 AND place_id IN (${marks}) GROUP BY place_id`,
	).bind(...ids).all<{ place_id: string; n: number }>();
	return json(Object.fromEntries(ids.map((id) => [id, results.find((r) => r.place_id === id)?.n ?? 0])));
}

async function write(request: Request, env: Env, placeId: string): Promise<Response> {
	if (!PLACE_ID.test(placeId)) return error(400, "Invalid placeId");
	const user = await signedInUser(request, env);
	if (!user) return error(401, "Please sign in", "login_required");
	let input: Record<string, unknown>;
	try {
		input = await request.json();
		if (!input || typeof input !== "object") throw 0;
	} catch {
		return error(400, "Body must be JSON");
	}
	const stars = input.stars;
	if (typeof stars !== "number" || !Number.isInteger(stars) || stars < 1 || stars > 5) return error(400, "Invalid stars", "bad_stars");
	const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
	const pros = text(input.pros), cons = text(input.cons);
	// Both sides are required (see the note at the top)
	if (pros.length < MIN_TEXT || pros.length > MAX_TEXT) return error(400, "Invalid pros", "bad_pros");
	if (cons.length < MIN_TEXT || cons.length > MAX_TEXT) return error(400, "Invalid cons", "bad_cons");
	const scores: Record<string, number> = {};
	if (input.scores && typeof input.scores === "object") {
		for (const [k, v] of Object.entries(input.scores as Record<string, unknown>)) {
			if (!SCORE_KEYS.includes(k)) return error(400, "Invalid score", "bad_scores");
			if (v === null || v === undefined) continue;
			if (typeof v !== "number" || !Number.isInteger(v) || v < 1 || v > 5) return error(400, "Invalid score", "bad_scores");
			scores[k] = v;
		}
	}
	const visited = typeof input.visited === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(input.visited) ? input.visited : null;
	const nickname = text(input.nickname).slice(0, 30) || user.nickname;

	const existing = await env.DB.prepare(`SELECT id FROM reviews WHERE place_id = ?1 AND owner_id = ?2`).bind(placeId, user.owner_id).first<{ id: number }>();
	if (!existing) {
		const recent = await env.DB.prepare(`SELECT COUNT(*) AS n FROM reviews WHERE owner_id = ?1 AND created_at > unixepoch() - 86400`)
			.bind(user.owner_id).first<{ n: number }>();
		if ((recent?.n ?? 0) >= MAX_REVIEWS_PER_DAY) return error(429, "Too many reviews today", "too_many_reviews");
	}
	// One review per account per place: writing again replaces it (and shows it again if its author had deleted it)
	await env.DB.prepare(
		`INSERT INTO reviews (place_id, owner_id, nickname, stars, scores, pros, cons, visited, created_at, updated_at, hidden)
		 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, unixepoch(), unixepoch(), 0)
		 ON CONFLICT (place_id, owner_id) DO UPDATE SET nickname = excluded.nickname, stars = excluded.stars, scores = excluded.scores,
		   pros = excluded.pros, cons = excluded.cons, visited = excluded.visited, updated_at = excluded.updated_at, hidden = 0`,
	).bind(placeId, user.owner_id, nickname, stars, JSON.stringify(scores), pros, cons, visited).run();
	// A replaced review starts again with no reports
	if (existing) await env.DB.prepare(`DELETE FROM review_reports WHERE review_id = ?1`).bind(existing.id).run();
	return json({ saved: true }, existing ? 200 : 201);
}

async function remove(request: Request, env: Env, id: number): Promise<Response> {
	const user = await signedInUser(request, env);
	if (!user) return error(401, "Please sign in", "login_required");
	const r = await env.DB.prepare(`UPDATE reviews SET hidden = 1 WHERE id = ?1 AND owner_id = ?2 AND hidden = 0`).bind(id, user.owner_id).run();
	return r.meta.changes ? json({ deleted: true }) : error(404, "Not found, or not yours");
}

async function report(request: Request, env: Env, id: number): Promise<Response> {
	let input: Record<string, unknown> | null = null;
	try { input = await request.json(); } catch { /* checked below */ }
	const reporter = typeof input?.deviceId === "string" && DEVICE_ID.test(input.deviceId) ? input.deviceId.toLowerCase() : null;
	if (!reporter) return error(400, "Invalid deviceId");
	const reason = typeof input?.reason === "string" ? input.reason.trim().slice(0, 200) : "";
	if (!reason) return error(400, "reason is required");
	if (!(await env.DB.prepare(`SELECT 1 FROM reviews WHERE id = ?1 AND hidden = 0`).bind(id).first())) return error(404, "Not found");
	await env.DB.prepare(`INSERT OR IGNORE INTO review_reports (review_id, owner_id, reason, created_at) VALUES (?1, ?2, ?3, unixepoch())`)
		.bind(id, reporter, reason).run();
	const n = (await env.DB.prepare(`SELECT COUNT(*) AS n FROM review_reports WHERE review_id = ?1`).bind(id).first<{ n: number }>())?.n ?? 0;
	const hidden = n >= REPORTS_TO_HIDE;
	if (hidden) await env.DB.prepare(`UPDATE reviews SET hidden = 1 WHERE id = ?1`).bind(id).run();
	return json({ hidden });
}

function parseScores(text: string): Record<string, number> {
	try {
		const o = JSON.parse(text);
		return o && typeof o === "object" ? o : {};
	} catch {
		return {};
	}
}
