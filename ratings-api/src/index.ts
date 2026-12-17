/**
 * DeafInformation API — a Cloudflare Worker backed by a D1 database.
 * Serves star ratings (below), the 困っている forum (/forum/..., see forum.ts)
 * official announcements for the ニュース page (/news, see news.ts), website accounts (/auth/..., see auth.ts)
 * events posted by signed-in users (/events, see events.ts) and written reviews of places (/reviews, see reviews.ts)
 * and verified profiles (/claims, see claims.ts),
 * and the reports staff decide on (/reports, see reports.ts). The admin chooses the staff (/staff, see staff.ts).
 * When a request carries a signed-in account token, ratings and forum requests act as that account.
 *
 * Each account can give each clinic one rating from 1 to 5 (signed in only). Rating again replaces the old
 * rating. Anyone can read the ratings. deviceId is the account's own ID while signed in (see resolveOwner).
 *
 *   GET    /ratings?deviceId=<id>          -> summaries for every rated clinic
 *   PUT    /ratings/<clinicId>             -> body {"deviceId": "...", "stars": 1-5}
 *   DELETE /ratings/<clinicId>?deviceId=<id> -> remove this device's rating
 *
 * Summaries look like {"clinicId": "...", "average": 4.3, "count": 12, "myRating": 5}.
 * myRating is 0 when this device has not rated the clinic (or no deviceId was given).
 */

import { handleForum } from "./forum";
import { handleNews } from "./news";
import { handleAuth, resolveOwner, signedInUser } from "./auth";
import { handleEvents } from "./events";
import { handleReviews } from "./reviews";
import { handleClaims, verifiedClaim } from "./claims";
import { handleReports } from "./reports";
import { handleStaff } from "./staff";
import { type Env, DEVICE_ID, error, json } from "./http";

interface Summary {
	clinicId: string;
	average: number;
	count: number;
	myRating: number;
}

const CLINIC_ID = /^[a-z0-9][a-z0-9-]{0,63}$/;

/**
 * Websites allowed to call this API from a browser (CORS). The apps don't need this; browsers do.
 * The GitHub Pages site, plus localhost for testing the website on your own PC.
 */
const ALLOWED_ORIGINS = [/^https:\/\/mwatkins-clms\.github\.io$/, /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/];

export default {
	async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
		// Browser "preflight" check before PUT/POST/DELETE from another website
		if (request.method === "OPTIONS") return withCors(request, new Response(null, { status: 204 }));
		return withCors(request, await route(request, env, ctx));
	},
} satisfies ExportedHandler<Env>;

/** Adds CORS headers when the request comes from an allowed website. */
function withCors(request: Request, response: Response): Response {
	const origin = request.headers.get("Origin");
	if (!origin || !ALLOWED_ORIGINS.some((re) => re.test(origin))) return response;
	const headers = new Headers(response.headers);
	headers.set("Access-Control-Allow-Origin", origin);
	headers.set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
	headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
	headers.set("Access-Control-Max-Age", "86400");
	headers.append("Vary", "Origin");
	return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

async function route(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
	{
		let url = new URL(request.url);
		const parts = url.pathname.split("/").filter(Boolean);

		if (parts[0] === "news") {
			try {
				return await handleNews(request, env, parts);
			} catch (e) {
				console.error("news error", e);
				return error(500, "Internal error");
			}
		}

		if (parts[0] === "auth") {
			try {
				return await handleAuth(request, env, ctx, parts);
			} catch (e) {
				console.error("auth error", e);
				return error(500, "Internal error");
			}
		}

		if (parts[0] === "claims") {
			try {
				return await handleClaims(request, env, parts, url);
			} catch (e) {
				console.error("claims error", e);
				return error(500, "Internal error");
			}
		}

		if (parts[0] === "staff") {
			try {
				return await handleStaff(request, env, parts, url);
			} catch (e) {
				console.error("staff error", e);
				return error(500, "Internal error");
			}
		}

		if (parts[0] === "reports") {
			try {
				return await handleReports(request, env, parts);
			} catch (e) {
				console.error("reports error", e);
				return error(500, "Internal error");
			}
		}

		// Ratings and forum: if signed in, act as the account (deviceId is replaced with the account's ID).
		if (parts[0] === "forum" || parts[0] === "ratings" || parts[0] === "events" || parts[0] === "reviews") {
			let resolved: Request | Response;
			try {
				resolved = await resolveOwner(request, env, url);
			} catch (e) {
				console.error("auth error", e);
				return error(500, "Internal error");
			}
			if (resolved instanceof Response) return resolved;
			request = resolved;
			url = new URL(request.url);
		}

		if (parts[0] === "events") {
			try {
				return await handleEvents(request, env, parts, url);
			} catch (e) {
				console.error("events error", e);
				return error(500, "Internal error");
			}
		}

		if (parts[0] === "reviews") {
			try {
				return await handleReviews(request, env, parts, url);
			} catch (e) {
				console.error("reviews error", e);
				return error(500, "Internal error");
			}
		}

		if (parts[0] === "forum") {
			try {
				return await handleForum(request, env, parts, url);
			} catch (e) {
				console.error("forum error", e);
				return error(500, "Internal error");
			}
		}

		if (parts[0] !== "ratings" || parts.length > 2) {
			return error(404, "Not found");
		}

		try {
			if (parts.length === 1 && request.method === "GET") {
				return await listSummaries(env, url.searchParams.get("deviceId"));
			}

			if (parts.length === 2) {
				const clinicId = decodeURIComponent(parts[1]);
				if (!CLINIC_ID.test(clinicId)) {
					return error(400, "Invalid clinicId");
				}
				if (request.method === "PUT" || request.method === "DELETE") {
					const user = await signedInUser(request, env);
					if (!user) return error(401, "Please sign in", "login_required");
					if (request.method === "PUT" && (await verifiedClaim(env, clinicId, user.owner_id))) return error(403, "You can't rate your own place", "own_place");
				}
				if (request.method === "PUT") return await putRating(env, clinicId, request);
				if (request.method === "DELETE") {
					return await deleteRating(env, clinicId, url.searchParams.get("deviceId"));
				}
			}

			return error(405, "Method not allowed");
		} catch (e) {
			console.error("ratings-api error", e);
			return error(500, "Internal error");
		}
	}
}

async function listSummaries(env: Env, deviceId: string | null): Promise<Response> {
	const device = deviceId && DEVICE_ID.test(deviceId) ? deviceId : "";
	const { results } = await env.DB.prepare(
		`SELECT clinic_id AS clinicId,
		        ROUND(AVG(stars), 2) AS average,
		        COUNT(*) AS count,
		        COALESCE(MAX(CASE WHEN device_id = ?1 THEN stars END), 0) AS myRating
		   FROM ratings
		  GROUP BY clinic_id`,
	)
		.bind(device)
		.all<Summary>();
	return json(results);
}

async function putRating(env: Env, clinicId: string, request: Request): Promise<Response> {
	let body: { deviceId?: unknown; stars?: unknown };
	try {
		body = await request.json();
	} catch {
		return error(400, "Body must be JSON");
	}

	const { deviceId, stars } = body;
	if (typeof deviceId !== "string" || !DEVICE_ID.test(deviceId)) {
		return error(400, "Invalid deviceId");
	}
	if (typeof stars !== "number" || !Number.isInteger(stars) || stars < 1 || stars > 5) {
		return error(400, "stars must be a whole number from 1 to 5");
	}

	await env.DB.prepare(
		`INSERT INTO ratings (clinic_id, device_id, stars, updated_at)
		 VALUES (?1, ?2, ?3, unixepoch())
		 ON CONFLICT (clinic_id, device_id)
		 DO UPDATE SET stars = excluded.stars, updated_at = excluded.updated_at`,
	)
		.bind(clinicId, deviceId.toLowerCase(), stars)
		.run();

	return json(await summaryFor(env, clinicId, deviceId.toLowerCase()));
}

async function deleteRating(env: Env, clinicId: string, deviceId: string | null): Promise<Response> {
	if (!deviceId || !DEVICE_ID.test(deviceId)) {
		return error(400, "Invalid deviceId");
	}
	await env.DB.prepare(`DELETE FROM ratings WHERE clinic_id = ?1 AND device_id = ?2`)
		.bind(clinicId, deviceId.toLowerCase())
		.run();

	return json(await summaryFor(env, clinicId, deviceId.toLowerCase()));
}

async function summaryFor(env: Env, clinicId: string, deviceId: string): Promise<Summary> {
	const row = await env.DB.prepare(
		`SELECT COALESCE(ROUND(AVG(stars), 2), 0) AS average,
		        COUNT(*) AS count,
		        COALESCE(MAX(CASE WHEN device_id = ?2 THEN stars END), 0) AS myRating
		   FROM ratings
		  WHERE clinic_id = ?1`,
	)
		.bind(clinicId, deviceId)
		.first<Omit<Summary, "clinicId">>();

	return { clinicId, average: row?.average ?? 0, count: row?.count ?? 0, myRating: row?.myRating ?? 0 };
}
