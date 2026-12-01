/**
 * Official announcements (お知らせ) for the app's ニュース page.
 *
 *   GET /news   -> newest 50 visible posts, pinned ones first
 *
 * There is deliberately no way to create or edit posts through the API. The site admin posts with
 * `npm run news` (scripts/post-news.mjs), which writes to the database using their Cloudflare login.
 */

import { type Env, error, json } from "./http";

const MAX_POSTS = 50;

export async function handleNews(request: Request, env: Env, parts: string[]): Promise<Response> {
	if (parts.length !== 1) return error(404, "Not found");
	if (request.method !== "GET") return error(405, "Method not allowed");

	const { results } = await env.DB.prepare(
		`SELECT id, category, title, body, pinned = 1 AS pinned, published_at AS publishedAt
		   FROM news_posts
		  WHERE hidden = 0
		  ORDER BY pinned DESC, published_at DESC, id DESC
		  LIMIT ?1`,
	)
		.bind(MAX_POSTS)
		.all<{ pinned: number }>();

	return json(results.map((r) => ({ ...r, pinned: r.pinned === 1 })));
}
