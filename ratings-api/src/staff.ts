/**
 * Who is ManoLink staff. Roles (users.role), each with everything the one before it can do:
 *   user   everyone
 *   staff  decides reports (reports.ts) and profile claims (claims.ts)
 *   admin  also adds and removes staff, here
 *
 *   GET  /staff                      -> [{username, nickname, role}, ...]   (admin)
 *   POST /staff  {username, staff}   -> makes an account staff (true) or an ordinary user (false)   (admin)
 *
 * Admins can't be made or removed through the API, only in the database (see README.md), so a stolen admin
 * session can't lock the real admin out. A change of role works at once, also for people already signed in.
 */

import { type Env, error, json } from "./http";
import { signedInUser } from "./auth";

export async function handleStaff(request: Request, env: Env, parts: string[]): Promise<Response> {
	const user = await signedInUser(request, env);
	if (!user) return error(401, "Please sign in", "login_required");
	if (user.role !== "admin") return error(403, "Admin only", "admin_only");
	if (parts.length !== 1) return error(404, "Not found");

	if (request.method === "GET") {
		const { results } = await env.DB.prepare(`SELECT username, nickname, role FROM users WHERE role <> 'user' ORDER BY role, username`).all();
		return json(results);
	}
	if (request.method !== "POST") return error(405, "Method not allowed");

	let input: Record<string, unknown> | null = null;
	try { input = await request.json(); } catch { /* checked below */ }
	const username = typeof input?.username === "string" ? input.username.trim() : "";
	if (!username || typeof input?.staff !== "boolean") return error(400, "Invalid username or staff");
	const changed = await env.DB.prepare(`UPDATE users SET role = ?2 WHERE username = ?1 AND role <> 'admin' RETURNING username, nickname, role`)
		.bind(username, input.staff ? "staff" : "user").first();
	if (changed) return json(changed);
	return (await env.DB.prepare(`SELECT 1 FROM users WHERE username = ?1`).bind(username).first())
		? error(403, "An admin can't be changed here", "is_admin")
		: error(404, "No such account", "user_not_found");
}
