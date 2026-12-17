/**
 * 通報 (reports): what ManoLink staff see and decide. Anyone can report a post; a report never hides it by itself,
 * because one person can send many reports. Reports are taken in by forum.ts and reviews.ts.
 *
 *   GET  /reports         -> {waiting: [post, ...], hidden: [post, ...]}   (staff)
 *   POST /reports/decide  {type, id, version, decision: hide|keep|restore}  (staff)
 *
 * type: question, answer (困っている / コミュニティ), review, or reply (a place's reply; id is the review's id).
 * version is the post's time of writing, sent back so that staff can't decide on text that changed meanwhile.
 * Staff can't decide on their own posts, or on reviews of a place whose profile they claimed.
 */

import { type Env, error, json } from "./http";
import { isStaff, signedInUser } from "./auth";

/** Each kind of post: its table and key, the column that says which text this is, and how its reports are found. */
const KINDS: Record<string, { table: string; key: string; version: string; reports: string }> = {
	question: { table: "forum_questions", key: "id", version: "created_at", reports: "forum_reports WHERE target_type = 'question' AND target_id" },
	answer: { table: "forum_answers", key: "id", version: "created_at", reports: "forum_reports WHERE target_type = 'answer' AND target_id" },
	review: { table: "reviews", key: "id", version: "updated_at", reports: "review_reports WHERE review_id" },
	reply: { table: "review_replies", key: "review_id", version: "updated_at", reports: "reply_reports WHERE review_id" },
};

const REPORTS = `
	SELECT target_type AS type, target_id AS id, reason, created_at, resolution, resolved_at FROM forum_reports
	UNION ALL SELECT 'review', review_id, reason, created_at, resolution, resolved_at FROM review_reports
	UNION ALL SELECT 'reply', review_id, reason, created_at, resolution, resolved_at FROM reply_reports`;

const POSTS = `
	SELECT 'question' AS type, id, hidden, created_at AS version, nickname, device_id AS owner, title, body, id AS thread, board, NULL AS place, as_staff AS staff FROM forum_questions
	UNION ALL SELECT 'answer', a.id, a.hidden, a.created_at, a.nickname, a.device_id, q.title, a.body, q.id, q.board, NULL, a.as_staff
	  FROM forum_answers a JOIN forum_questions q ON q.id = a.question_id
	UNION ALL SELECT 'review', id, hidden, updated_at, nickname, owner_id, NULL, '良かった点：' || pros || char(10) || '気になった点：' || cons, NULL, NULL, place_id, as_staff FROM reviews
	UNION ALL SELECT 'reply', p.review_id, p.hidden, p.updated_at, c.org_name, c.owner_id, NULL, p.body, NULL, NULL, c.place_id, 0
	  FROM review_replies p JOIN place_claims c ON c.id = p.claim_id`;

type Row = Post & { reason: string; reported_at: number };

export interface Post {
	type: string; id: number; hidden: number; version: number; nickname: string; owner: string; title: string | null; body: string;
	thread: number | null; board: string | null; place: string | null; staff: number;
}

/** Everything an account wrote that others can see, or that staff hid (not what its author deleted), newest first. For staff.ts. */
export async function postsBy(env: Env, owner: string): Promise<Post[]> {
	const { results } = await env.DB.prepare(
		`SELECT * FROM (${POSTS}) p WHERE p.owner = ?1 AND (p.hidden = 0 OR EXISTS (
		    SELECT 1 FROM (${REPORTS}) r WHERE r.type = p.type AND r.id = p.id AND r.resolution = 'hide'))
		  ORDER BY p.version DESC LIMIT 1000`,
	).bind(owner).all<Post>();
	return results;
}

export async function handleReports(request: Request, env: Env, parts: string[]): Promise<Response> {
	const user = await signedInUser(request, env);
	if (!user) return error(401, "Please sign in", "login_required");
	if (!isStaff(user)) return error(403, "Staff only", "staff_only");
	if (parts.length === 1 && request.method === "GET") return list(env, user.owner_id);
	if (parts.length === 2 && parts[1] === "decide" && request.method === "POST") return decide(request, env, user.owner_id);
	return error(404, "Not found");
}

async function list(env: Env, staff: string): Promise<Response> {
	const get = async (where: string, order: string) => {
		const { results } = await env.DB.prepare(
			`SELECT p.*, r.reason, r.created_at AS reported_at FROM (${REPORTS}) r JOIN (${POSTS}) p ON p.type = r.type AND p.id = r.id
			  WHERE ${where} ORDER BY ${order} LIMIT 500`,
		).all<Row>();
		// One entry per post, with all its reports
		const posts = new Map<string, Record<string, unknown> & { reports: { reason: string; at: number }[] }>();
		for (const r of results) {
			const key = `${r.type}:${r.id}`;
			if (!posts.has(key)) {
				posts.set(key, {
					type: r.type, id: r.id, version: r.version, nickname: r.nickname, title: r.title, body: r.body,
					thread: r.thread, board: r.board, placeId: r.place, own: r.owner === staff, reports: [],
				});
			}
			posts.get(key)!.reports.push({ reason: r.reason, at: r.reported_at });
		}
		return [...posts.values()];
	};
	return json({
		waiting: await get("r.resolved_at IS NULL AND p.hidden = 0", "r.created_at"),
		hidden: await get("r.resolution = 'hide' AND p.hidden = 1", "r.resolved_at DESC"),
	});
}

async function decide(request: Request, env: Env, staff: string): Promise<Response> {
	let input: Record<string, unknown> | null = null;
	try { input = await request.json(); } catch { /* checked below */ }
	const type = String(input?.type), id = Number(input?.id), version = Number(input?.version), decision = input?.decision;
	return settle(env, staff, type, id, version, decision);
}

/** Carries out a decision on a post. Also used by the admin's page about one person's posts (staff.ts). */
export async function settle(env: Env, staff: string, type: string, id: number, version: number, decision: unknown): Promise<Response> {
	const kind = Object.hasOwn(KINDS, type) ? KINDS[type] : null;
	if (!kind || !Number.isInteger(id) || !Number.isInteger(version) || !["hide", "keep", "restore"].includes(String(decision))) {
		return error(400, "Invalid decision");
	}
	const post = await env.DB.prepare(`SELECT hidden, version, owner, place FROM (${POSTS}) WHERE type = ?1 AND id = ?2`)
		.bind(type, id).first<{ hidden: number; version: number; owner: string; place: string | null }>();
	if (!post || post.version !== version || post.hidden !== (decision === "restore" ? 1 : 0)) return error(409, "The post changed", "post_changed");
	if (post.owner === staff) return error(403, "Staff can't decide on their own posts", "own_post");
	if (post.place && (await env.DB.prepare(`SELECT 1 FROM place_claims WHERE place_id = ?1 AND owner_id = ?2`).bind(post.place, staff).first())) {
		return error(403, "Staff can't decide on reviews of their own place", "own_post");
	}

	const { table, key, version: column, reports } = kind;
	const resolve = (resolution: string, which: string) => env.DB.prepare(
		`UPDATE ${reports.replace(" WHERE", ` SET resolved_at = unixepoch(), resolved_by = ?2, resolution = '${resolution}' WHERE`)} = ?1 AND ${which}`,
	).bind(id, staff);
	if (decision === "keep") {
		await resolve("keep", "resolved_at IS NULL").run();
		return json({ hidden: false });
	}
	const hide = decision === "hide";
	// Hiding needs a waiting report, and only a post staff hid can come back (one its author deleted has no 'hide' decision)
	if (!(await env.DB.prepare(`SELECT 1 FROM ${reports} = ?1 AND ${hide ? "resolved_at IS NULL" : "resolution = 'hide'"}`).bind(id).first())) return error(409, "Nothing to decide", "post_changed");
	const changed = await env.DB.prepare(`UPDATE ${table} SET hidden = ?2 WHERE ${key} = ?1 AND ${column} = ?3 AND hidden = ?4`)
		.bind(id, hide ? 1 : 0, version, hide ? 0 : 1).run();
	if (!changed.meta.changes) return error(409, "The post changed", "post_changed");
	await (hide ? resolve("hide", "resolved_at IS NULL") : resolve("keep", "resolution = 'hide'")).run();
	if (hide && type === "answer") await env.DB.prepare(`UPDATE forum_questions SET accepted_answer_id = NULL WHERE accepted_answer_id = ?1`).bind(id).run();
	return json({ hidden: hide });
}

/** The admin hides a post nobody reported: files a report from the admin, then settles it like any other. Used by staff.ts. */
export async function hideUnreported(env: Env, admin: string, type: string, id: number, version: number): Promise<Response> {
	const target = type === "question" || type === "answer"
		? { into: "forum_reports (target_type, target_id, device_id, reason, created_at) VALUES (?3, ?1, ?2,", key: "target_type, target_id, device_id" }
		: { into: `${type === "reply" ? "reply" : "review"}_reports (review_id, owner_id, reason, created_at) VALUES (?1, ?2,`, key: "review_id, owner_id" };
	const args = type === "question" || type === "answer" ? [id, admin, type] : [id, admin];
	await env.DB.prepare(
		`INSERT INTO ${target.into} '管理者の確認', unixepoch())
		 ON CONFLICT (${target.key}) DO UPDATE SET resolved_at = NULL, resolved_by = NULL, resolution = NULL`,
	).bind(...args).run();
	return settle(env, admin, type, id, version, "hide");
}

/** Whether staff hid this review (so its author can't bring it back by writing it again). Used by reviews.ts. */
export async function hiddenByStaff(env: Env, reviewId: number): Promise<boolean> {
	return !!(await env.DB.prepare(
		`SELECT 1 FROM reviews v JOIN review_reports r ON r.review_id = v.id WHERE v.id = ?1 AND v.hidden = 1 AND r.resolution = 'hide'`,
	).bind(reviewId).first());
}

/** How many reported posts and profile claims are waiting for staff (shown to staff next to their name). */
export async function staffTodo(env: Env): Promise<{ reports: number; claims: number }> {
	const row = await env.DB.prepare(
		`SELECT (SELECT COUNT(DISTINCT r.type || r.id) FROM (${REPORTS}) r JOIN (${POSTS}) p ON p.type = r.type AND p.id = r.id
		          WHERE r.resolved_at IS NULL AND p.hidden = 0) AS reports,
		        (SELECT COUNT(*) FROM place_claims WHERE status = 'review') AS claims`,
	).first<{ reports: number; claims: number }>();
	return row ?? { reports: 0, claims: 0 };
}
