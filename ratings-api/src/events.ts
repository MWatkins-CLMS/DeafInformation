/**
 * Events posted by signed-in users (website イベントを作る). Shown with the app's sample events.
 *
 *   GET    /events?deviceId=   -> upcoming events (and ones that started in the last day), soonest first
 *   POST   /events             -> create (signed in only)  {title, organizer, categories[], hasInterpreter,
 *                                 startsAt "YYYY-MM-DDTHH:MM", online, prefecture, address, venue, lat, lon,
 *                                 description, url}
 *   DELETE /events/<id>        -> the poster removes their own event (signed in only)
 *
 * Each event comes back as {id: "user-event-<n>", title, organizer, categories, hasInterpreter, startsAt,
 * venue, prefecture, address, lat, lon, description, url, postedBy, mine} — the same shape as the app's
 * events, so the website lists, maps, filters and rates them the same way (ratings use the id).
 */

import { type Env, error, json } from "./http";
import { signedInUser } from "./auth";
import { checkName, soundsOfficial, usesBrand } from "./names";

/** Must match EventCategories in the app (DeafInformation/Models/EventCategory.cs). */
const CATEGORIES = ["sign-language", "social", "cultural", "experience"];
/** A prefecture name (the website offers the 47 in a list; this just keeps out anything else). */
const PREFECTURE = /^(北海道|東京都|京都府|大阪府|[^\s\d]{2,3}県)$/;
const LIMITS = { title: 100, organizer: 60, venue: 60, address: 100, description: 2000, url: 300 };
const MAX_EVENTS_PER_DAY = 10; // per account

interface Row {
	id: number; owner_id: string; nickname: string; as_staff: number; title: string; organizer: string; categories: string;
	has_interpreter: number; starts_at: string; online: number; prefecture: string | null; address: string | null;
	venue: string | null; lat: number | null; lon: number | null; description: string; url: string | null;
}

export async function handleEvents(request: Request, env: Env, parts: string[], url: URL): Promise<Response> {
	const id = parts[1] === undefined ? undefined : Number(parts[1]);
	if (parts.length > 2 || (id !== undefined && (!Number.isInteger(id) || id <= 0))) return error(404, "Not found");
	if (id === undefined && request.method === "GET") return list(env, url.searchParams.get("deviceId") ?? "");
	if (id === undefined && request.method === "POST") return create(request, env);
	if (id !== undefined && request.method === "DELETE") return remove(request, env, id);
	return error(405, "Method not allowed");
}

async function list(env: Env, deviceId: string): Promise<Response> {
	const since = japanTime(Date.now() - 24 * 3600 * 1000);
	const { results } = await env.DB.prepare(
		`SELECT * FROM user_events WHERE hidden = 0 AND starts_at >= ?1 ORDER BY starts_at LIMIT 300`,
	).bind(since).all<Row>();
	return json(results.map((r) => toEvent(r, deviceId.toLowerCase())));
}

async function create(request: Request, env: Env): Promise<Response> {
	const user = await signedInUser(request, env);
	if (!user) return error(401, "Please sign in", "login_required");
	let input: Record<string, unknown>;
	try {
		input = await request.json();
		if (!input || typeof input !== "object") throw 0;
	} catch {
		return error(400, "Body must be JSON");
	}

	const text = (key: keyof typeof LIMITS, required: boolean) => {
		const v = typeof input[key] === "string" ? (input[key] as string).trim() : "";
		if (v.length > LIMITS[key] || (required && !v)) throw new BadInput(key);
		return v || null;
	};
	try {
		const title = text("title", true)!;
		const organizer = text("organizer", true)!;
		// The mark goes on the poster's nickname, when that or the organiser sounds like ManoLink
		const name = await checkName(request, env, organizer, soundsOfficial(user.nickname), usesBrand);
		if (name.refused) return name.refused;
		const description = text("description", false) ?? "";
		const link = text("url", false);
		if (link && !/^https?:\/\/[^\s]+$/.test(link)) throw new BadInput("url");

		const categories = Array.isArray(input.categories) ? [...new Set(input.categories)] : [];
		if (!categories.length || !categories.every((c) => typeof c === "string" && CATEGORIES.includes(c))) throw new BadInput("categories");

		// "YYYY-MM-DDTHH:MM" in Japan time; must not be in the past.
		const when = typeof input.startsAt === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(input.startsAt) ? input.startsAt : null;
		if (!when || Number.isNaN(Date.parse(`${when}:00+09:00`))) throw new BadInput("startsAt");
		const startsAt = `${when}:00+09:00`;
		if (Date.parse(startsAt) < Date.now() - 3600 * 1000) throw new BadInput("startsAt_past");

		const online = input.online === true;
		let prefecture = null, address = null, venue = null, lat = null, lon = null;
		if (!online) {
			prefecture = typeof input.prefecture === "string" && PREFECTURE.test(input.prefecture) ? input.prefecture : null;
			if (!prefecture) throw new BadInput("prefecture");
			address = text("address", false);
			venue = text("venue", false);
			const la = input.lat, lo = input.lon;
			if (la !== null && la !== undefined) {
				// Japan, roughly (including Okinawa and the outlying islands)
				if (typeof la !== "number" || typeof lo !== "number" || la < 20 || la > 46 || lo < 122 || lo > 154) throw new BadInput("location");
				lat = Math.round(la * 1e6) / 1e6;
				lon = Math.round(lo * 1e6) / 1e6;
			}
		}

		const recent = await env.DB.prepare(`SELECT COUNT(*) AS n FROM user_events WHERE owner_id = ?1 AND created_at > unixepoch() - 86400`)
			.bind(user.owner_id).first<{ n: number }>();
		if ((recent?.n ?? 0) >= MAX_EVENTS_PER_DAY) return error(429, "Too many events today", "too_many_events");

		const row = await env.DB.prepare(
			`INSERT INTO user_events (owner_id, nickname, title, organizer, categories, has_interpreter, starts_at, online,
			                          prefecture, address, venue, lat, lon, description, url, as_staff, created_at)
			 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, unixepoch())
			 RETURNING *`,
		).bind(user.owner_id, user.nickname, title, organizer, categories.join(","), input.hasInterpreter === true ? 1 : 0, startsAt,
			online ? 1 : 0, prefecture, address, venue, lat, lon, description, link, name.asStaff).first<Row>();
		return json(toEvent(row!, user.owner_id), 201);
	} catch (e) {
		if (e instanceof BadInput) return error(400, `Invalid ${e.field}`, `bad_${e.field}`);
		throw e;
	}
}

async function remove(request: Request, env: Env, id: number): Promise<Response> {
	const user = await signedInUser(request, env);
	if (!user) return error(401, "Please sign in", "login_required");
	const r = await env.DB.prepare(`UPDATE user_events SET hidden = 1 WHERE id = ?1 AND owner_id = ?2 AND hidden = 0`).bind(id, user.owner_id).run();
	return r.meta.changes ? json({ deleted: true }) : error(404, "Not found, or not yours");
}

function toEvent(r: Row, ownerId: string) {
	return {
		id: `user-event-${r.id}`, title: r.title, organizer: r.organizer, categories: r.categories.split(","),
		hasInterpreter: r.has_interpreter === 1, startsAt: r.starts_at, online: r.online === 1,
		venue: r.venue, prefecture: r.online ? "オンライン" : r.prefecture, address: r.address, lat: r.lat, lon: r.lon,
		description: r.description, url: r.url, postedBy: r.nickname, staff: r.as_staff === 1, mine: !!ownerId && r.owner_id === ownerId,
	};
}

/** "YYYY-MM-DDTHH:MM:SS+09:00" for a moment, in Japan time (the format starts_at is stored in). */
function japanTime(ms: number): string {
	return new Date(ms + 9 * 3600 * 1000).toISOString().slice(0, 19) + "+09:00";
}

class BadInput {
	constructor(readonly field: string) {}
}
