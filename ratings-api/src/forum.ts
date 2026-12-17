/**
 * Forum API for the app's 困っている page: people post troubles (questions), others answer,
 * anyone can mark posts 役に立った (helpful), and the asker can mark one answer as 解決した (solved).
 * The same API runs the website's コミュニティ board (board=community): opinions and discussion topics
 * (posts) with comments (answers) and 役に立った votes, under its own categories. Without a board, requests
 * are for 困っている (board=trouble), so the app is unchanged.
 *
 *   GET    /forum/questions?deviceId=&board=&category=&q=&sort=new|helpful|unanswered&offset=
 *   POST   /forum/questions                    {deviceId, nickname, board, category, title, body, asStaff?}
 *   GET    /forum/questions/<id>?deviceId=      -> question with its answers
 *   DELETE /forum/questions/<id>?deviceId=      -> author removes their own question
 *   POST   /forum/questions/<id>/answers        {deviceId, nickname, body, asStaff?}
 *   POST   /forum/questions/<id>/accept         {deviceId, answerId}   (answerId null to un-mark)
 *   DELETE /forum/answers/<id>?deviceId=        -> author removes their own answer
 *   POST   /forum/votes                         {deviceId, targetType, targetId}  (toggles 役に立った)
 *   POST   /forum/reports                       {deviceId, targetType, targetId, reason}
 *
 * Posts come back with staff: true when they carry the ✓ スタッフ mark (names.ts).
 *
 * Safety: reported posts are checked by ManoLink staff, who decide whether to hide them (reports.ts), and each device
 * may only post a limited number of questions/answers per hour.
 */

import { type Env, DEVICE_ID, error, json } from "./http";
import { checkName } from "./names";

export const CATEGORIES = [
	"discrimination", // 差別・偏見
	"work", // 職場・仕事
	"school", // 学校・教育
	"medical", // 医療・病院
	"government", // 行政・手続き
	"daily-life", // 日常生活のバリア
	"communication", // 手話・コミュニケーション
	"other", // その他
] as const;

/** The コミュニティ board's categories. */
export const COMMUNITY_CATEGORIES = [
	"deaf-culture", // ろう文化
	"future", // これからの予想
	"suggestion", // 提案・アイデア
	"opinion", // 意見・話題
	"other", // その他
] as const;

const BOARDS: Record<string, readonly string[]> = { trouble: CATEGORIES, community: COMMUNITY_CATEGORIES };

const MAX_QUESTIONS_PER_HOUR = 5;
const MAX_ANSWERS_PER_HOUR = 20;
const PAGE_SIZE = 30;
const LIMITS = { nickname: 30, title: 120, body: 5000, reason: 200 };

type TargetType = "question" | "answer";

export async function handleForum(request: Request, env: Env, parts: string[], url: URL): Promise<Response> {
	const method = request.method;
	const [, resource, idText, sub] = parts; // parts[0] === "forum"
	const id = idText === undefined ? undefined : Number(idText);
	if (idText !== undefined && (!Number.isInteger(id) || id! <= 0)) return error(400, "Invalid id");

	if (resource === "questions") {
		if (id === undefined && method === "GET") return listQuestions(env, url);
		if (id === undefined && method === "POST") {
			const input = await body(request);
			const name = await checkName(request, env, input?.nickname, input?.asStaff);
			return name.refused ?? createQuestion(env, input, name.asStaff);
		}
		if (id !== undefined && sub === undefined && method === "GET") return getQuestion(env, id, url.searchParams.get("deviceId"));
		if (id !== undefined && sub === undefined && method === "DELETE") return deleteOwn(env, "question", id, url.searchParams.get("deviceId"));
		if (id !== undefined && sub === "answers" && method === "POST") {
			const input = await body(request);
			const name = await checkName(request, env, input?.nickname, input?.asStaff);
			return name.refused ?? createAnswer(env, id, input, name.asStaff);
		}
		if (id !== undefined && sub === "accept" && method === "POST") return acceptAnswer(env, id, await body(request));
	}
	if (resource === "answers" && id !== undefined && sub === undefined && method === "DELETE") {
		return deleteOwn(env, "answer", id, url.searchParams.get("deviceId"));
	}
	if (resource === "votes" && id === undefined && method === "POST") return toggleVote(env, await body(request));
	if (resource === "reports" && id === undefined && method === "POST") return report(env, await body(request));

	return error(404, "Not found");
}

// ---------- Questions ----------

async function listQuestions(env: Env, url: URL): Promise<Response> {
	const device = validDevice(url.searchParams.get("deviceId")) ?? "";
	const board = url.searchParams.get("board") || "trouble";
	if (!BOARDS[board]) return error(400, "Invalid board");
	const category = url.searchParams.get("category");
	const search = (url.searchParams.get("q") ?? "").trim().slice(0, 100);
	const sort = url.searchParams.get("sort") ?? "new";
	const offset = Math.max(0, Math.min(10_000, Number(url.searchParams.get("offset")) || 0));

	const where = ["q.hidden = 0"];
	const args: unknown[] = [device, board];
	where.push("q.board = ?2");
	if (category) {
		if (!isCategory(category, board)) return error(400, "Invalid category");
		args.push(category);
		where.push(`q.category = ?${args.length}`);
	}
	if (search) {
		args.push(`%${search.replace(/[\\%_]/g, (c) => "\\" + c)}%`);
		where.push(`(q.title LIKE ?${args.length} ESCAPE '\\' OR q.body LIKE ?${args.length} ESCAPE '\\')`);
	}
	if (sort === "unanswered") {
		where.push("NOT EXISTS (SELECT 1 FROM forum_answers a WHERE a.question_id = q.id AND a.hidden = 0)");
	}

	const orderBy =
		sort === "helpful" ? "helpfulCount DESC, q.created_at DESC, q.id DESC" : "q.created_at DESC, q.id DESC";

	args.push(PAGE_SIZE, offset);
	const { results } = await env.DB.prepare(
		`SELECT q.id, q.nickname, q.category, q.title,
		        SUBSTR(q.body, 1, 140) AS excerpt,
		        q.created_at AS createdAt,
		        (SELECT COUNT(*) FROM forum_answers a WHERE a.question_id = q.id AND a.hidden = 0) AS answerCount,
		        (SELECT COUNT(*) FROM forum_votes v WHERE v.target_type = 'question' AND v.target_id = q.id) AS helpfulCount,
		        q.accepted_answer_id IS NOT NULL AS solved,
		        q.as_staff AS staff,
		        q.device_id = ?1 AS mine
		   FROM forum_questions q
		  WHERE ${where.join(" AND ")}
		  ORDER BY ${orderBy}
		  LIMIT ?${args.length - 1} OFFSET ?${args.length}`,
	)
		.bind(...args)
		.all();
	return json(results.map(toBooleans));
}

async function createQuestion(env: Env, input: Record<string, unknown> | null, asStaff: 0 | 1): Promise<Response> {
	if (!input) return error(400, "Body must be JSON");
	const device = validDevice(input.deviceId);
	if (!device) return error(400, "Invalid deviceId");
	const nickname = text(input.nickname, LIMITS.nickname);
	const title = text(input.title, LIMITS.title);
	const bodyText = text(input.body, LIMITS.body);
	if (!nickname) return error(400, `nickname is required (max ${LIMITS.nickname} characters)`);
	if (!title) return error(400, `title is required (max ${LIMITS.title} characters)`);
	if (!bodyText) return error(400, `body is required (max ${LIMITS.body} characters)`);
	const board = input.board === undefined || input.board === null ? "trouble" : input.board;
	if (typeof board !== "string" || !BOARDS[board]) return error(400, "Invalid board");
	if (typeof input.category !== "string" || !isCategory(input.category, board)) return error(400, "Invalid category");

	if ((await recentPosts(env, "forum_questions", device)) >= MAX_QUESTIONS_PER_HOUR) {
		return error(429, "Too many questions from this device. Please try again later.");
	}

	const row = await env.DB.prepare(
		`INSERT INTO forum_questions (device_id, nickname, category, title, body, board, as_staff, created_at)
		 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, unixepoch()) RETURNING id`,
	)
		.bind(device, nickname, input.category, title, bodyText, board, asStaff)
		.first<{ id: number }>();
	return json({ id: row!.id }, 201);
}

async function getQuestion(env: Env, id: number, deviceIdParam: string | null): Promise<Response> {
	const device = validDevice(deviceIdParam) ?? "";
	const question = await env.DB.prepare(
		`SELECT q.id, q.nickname, q.board, q.category, q.title, q.body, q.created_at AS createdAt,
		        q.accepted_answer_id AS acceptedAnswerId,
		        (SELECT COUNT(*) FROM forum_votes v WHERE v.target_type = 'question' AND v.target_id = q.id) AS helpfulCount,
		        EXISTS (SELECT 1 FROM forum_votes v WHERE v.target_type = 'question' AND v.target_id = q.id AND v.device_id = ?2) AS votedByMe,
		        q.as_staff AS staff,
		        q.device_id = ?2 AS mine
		   FROM forum_questions q
		  WHERE q.id = ?1 AND q.hidden = 0`,
	)
		.bind(id, device)
		.first();
	if (!question) return error(404, "Question not found");

	const { results: answers } = await env.DB.prepare(
		`SELECT a.id, a.nickname, a.body, a.created_at AS createdAt,
		        (SELECT COUNT(*) FROM forum_votes v WHERE v.target_type = 'answer' AND v.target_id = a.id) AS helpfulCount,
		        EXISTS (SELECT 1 FROM forum_votes v WHERE v.target_type = 'answer' AND v.target_id = a.id AND v.device_id = ?2) AS votedByMe,
		        a.as_staff AS staff,
		        a.device_id = ?2 AS mine,
		        a.id = ?3 AS accepted
		   FROM forum_answers a
		  WHERE a.question_id = ?1 AND a.hidden = 0
		  ORDER BY accepted DESC, helpfulCount DESC, a.created_at ASC`,
	)
		.bind(id, device, (question.acceptedAnswerId as number | null) ?? -1)
		.all();

	return json({ question: toBooleans(question), answers: answers.map(toBooleans) });
}

// ---------- Answers ----------

async function createAnswer(env: Env, questionId: number, input: Record<string, unknown> | null, asStaff: 0 | 1): Promise<Response> {
	if (!input) return error(400, "Body must be JSON");
	const device = validDevice(input.deviceId);
	if (!device) return error(400, "Invalid deviceId");
	const nickname = text(input.nickname, LIMITS.nickname);
	const bodyText = text(input.body, LIMITS.body);
	if (!nickname) return error(400, `nickname is required (max ${LIMITS.nickname} characters)`);
	if (!bodyText) return error(400, `body is required (max ${LIMITS.body} characters)`);
	if (!(await visible(env, "question", questionId))) return error(404, "Question not found");

	if ((await recentPosts(env, "forum_answers", device)) >= MAX_ANSWERS_PER_HOUR) {
		return error(429, "Too many answers from this device. Please try again later.");
	}

	const row = await env.DB.prepare(
		`INSERT INTO forum_answers (question_id, device_id, nickname, body, as_staff, created_at)
		 VALUES (?1, ?2, ?3, ?4, ?5, unixepoch()) RETURNING id`,
	)
		.bind(questionId, device, nickname, bodyText, asStaff)
		.first<{ id: number }>();
	return json({ id: row!.id }, 201);
}

async function acceptAnswer(env: Env, questionId: number, input: Record<string, unknown> | null): Promise<Response> {
	if (!input) return error(400, "Body must be JSON");
	const device = validDevice(input.deviceId);
	if (!device) return error(400, "Invalid deviceId");
	const answerId = input.answerId === null ? null : Number(input.answerId);
	if (answerId !== null && (!Number.isInteger(answerId) || answerId <= 0)) return error(400, "Invalid answerId");

	const owner = await env.DB.prepare(`SELECT device_id FROM forum_questions WHERE id = ?1 AND hidden = 0`)
		.bind(questionId)
		.first<{ device_id: string }>();
	if (!owner) return error(404, "Question not found");
	if (owner.device_id !== device) return error(403, "Only the person who asked can mark an answer as solved");

	if (answerId !== null) {
		const belongs = await env.DB.prepare(`SELECT 1 FROM forum_answers WHERE id = ?1 AND question_id = ?2 AND hidden = 0`)
			.bind(answerId, questionId)
			.first();
		if (!belongs) return error(400, "That answer is not on this question");
	}

	await env.DB.prepare(`UPDATE forum_questions SET accepted_answer_id = ?1 WHERE id = ?2`).bind(answerId, questionId).run();
	return json({ acceptedAnswerId: answerId });
}

// ---------- Votes, reports, deleting ----------

async function toggleVote(env: Env, input: Record<string, unknown> | null): Promise<Response> {
	const target = parseTarget(input);
	if (typeof target === "string") return error(400, target);
	const { device, type, id } = target;
	if (!(await visible(env, type, id))) return error(404, "Post not found");

	const removed = await env.DB.prepare(
		`DELETE FROM forum_votes WHERE target_type = ?1 AND target_id = ?2 AND device_id = ?3`,
	)
		.bind(type, id, device)
		.run();
	if (removed.meta.changes === 0) {
		await env.DB.prepare(
			`INSERT INTO forum_votes (target_type, target_id, device_id, created_at) VALUES (?1, ?2, ?3, unixepoch())`,
		)
			.bind(type, id, device)
			.run();
	}

	const count = await env.DB.prepare(`SELECT COUNT(*) AS n FROM forum_votes WHERE target_type = ?1 AND target_id = ?2`)
		.bind(type, id)
		.first<{ n: number }>();
	return json({ helpfulCount: count?.n ?? 0, votedByMe: removed.meta.changes === 0 });
}

/** Takes in a report for staff to check. The post stays until they decide. */
async function report(env: Env, input: Record<string, unknown> | null): Promise<Response> {
	const target = parseTarget(input);
	if (typeof target === "string") return error(400, target);
	const { device, type, id } = target;
	const reason = text(input!.reason, LIMITS.reason) ?? "";
	if (!(await visible(env, type, id))) return error(404, "Post not found");

	await env.DB.prepare(
		`INSERT OR IGNORE INTO forum_reports (target_type, target_id, device_id, reason, created_at)
		 VALUES (?1, ?2, ?3, ?4, unixepoch())`,
	)
		.bind(type, id, device, reason)
		.run();
	return json({ received: true });
}

async function deleteOwn(env: Env, type: TargetType, id: number, deviceIdParam: string | null): Promise<Response> {
	const device = validDevice(deviceIdParam);
	if (!device) return error(400, "Invalid deviceId");
	const result = await env.DB.prepare(`UPDATE ${table(type)} SET hidden = 1 WHERE id = ?1 AND device_id = ?2 AND hidden = 0`)
		.bind(id, device)
		.run();
	if (result.meta.changes === 0) return error(404, "Post not found, or not yours");
	if (type === "answer") {
		await env.DB.prepare(`UPDATE forum_questions SET accepted_answer_id = NULL WHERE accepted_answer_id = ?1`).bind(id).run();
	}
	return json({ deleted: true });
}

// ---------- Helpers ----------

async function body(request: Request): Promise<Record<string, unknown> | null> {
	try {
		const parsed = await request.json();
		return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
	} catch {
		return null;
	}
}

function validDevice(value: unknown): string | null {
	return typeof value === "string" && DEVICE_ID.test(value) ? value.toLowerCase() : null;
}

/** Trimmed text of 1..max characters, or null. */
function text(value: unknown, max: number): string | null {
	if (typeof value !== "string") return null;
	const trimmed = value.trim();
	return trimmed.length > 0 && trimmed.length <= max ? trimmed : null;
}

function isCategory(value: string, board = "trouble"): boolean {
	return (BOARDS[board] ?? []).includes(value);
}

function table(type: TargetType): string {
	return type === "question" ? "forum_questions" : "forum_answers";
}

function parseTarget(input: Record<string, unknown> | null): { device: string; type: TargetType; id: number } | string {
	if (!input) return "Body must be JSON";
	const device = validDevice(input.deviceId);
	if (!device) return "Invalid deviceId";
	if (input.targetType !== "question" && input.targetType !== "answer") return "targetType must be question or answer";
	const id = Number(input.targetId);
	if (!Number.isInteger(id) || id <= 0) return "Invalid targetId";
	return { device, type: input.targetType, id };
}

async function visible(env: Env, type: TargetType, id: number): Promise<boolean> {
	return !!(await env.DB.prepare(`SELECT 1 FROM ${table(type)} WHERE id = ?1 AND hidden = 0`).bind(id).first());
}

async function recentPosts(env: Env, tableName: "forum_questions" | "forum_answers", device: string): Promise<number> {
	const row = await env.DB.prepare(
		`SELECT COUNT(*) AS n FROM ${tableName} WHERE device_id = ?1 AND created_at > unixepoch() - 3600`,
	)
		.bind(device)
		.first<{ n: number }>();
	return row?.n ?? 0;
}

/** SQLite returns 0/1 for boolean expressions; turn the known flag columns into real booleans. */
function toBooleans<T extends Record<string, unknown>>(row: T): T {
	const out: Record<string, unknown> = { ...row };
	for (const key of ["solved", "mine", "staff", "votedByMe", "accepted"]) {
		if (key in out) out[key] = out[key] === 1 || out[key] === true;
	}
	return out as T;
}
