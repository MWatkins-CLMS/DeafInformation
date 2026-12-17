/**
 * Who is ManoLink staff. Roles (users.role), each with everything the one before it can do:
 *   user   everyone
 *   staff  decides reports (reports.ts) and profile claims (claims.ts), and posts with the ✓ スタッフ mark (names.ts)
 *   admin  also adds and removes staff, here
 *
 *   GET  /staff                      -> [{username, nickname, role, removedAt}, ...]  staff now, and former staff   (admin)
 *   POST /staff  {username, staff}   -> makes an account staff (true) or an ordinary user (false)   (admin)
 *   GET  /staff/posts?username=      -> {username, nickname, role, removedAt, posts: [...]}   (admin)
 *   POST /staff/posts {username, type, id, version, hidden}  -> hides a post of theirs, or shows it again   (admin)
 *
 * The mark stays on what someone posted as staff after they are removed, so the admin gets their whole post history to
 * go through. Only for staff and former staff: nobody can look up which posts an ordinary account wrote.
 *
 * Admins can't be made or removed through the API, only in the database (see README.md), so a stolen admin
 * session can't lock the real admin out. A change of role works at once, also for people already signed in.
 */

import { type Env, error, json } from "./http";
import { signedInUser } from "./auth";
import { hideUnreported, postsBy, settle } from "./reports";

interface Person { username: string; nickname: string; role: string; staff_removed_at: number | null; owner_id: string }

export async function handleStaff(request: Request, env: Env, parts: string[], url: URL): Promise<Response> {
	const admin = await signedInUser(request, env);
	if (!admin) return error(401, "Please sign in", "login_required");
	if (admin.role !== "admin") return error(403, "Admin only", "admin_only");
	const posts = parts[1] === "posts";
	if (parts.length > 2 || (parts.length === 2 && !posts)) return error(404, "Not found");

	if (request.method === "GET") return posts ? history(env, url.searchParams.get("username")) : list(env);
	if (request.method !== "POST") return error(405, "Method not allowed");
	let input: Record<string, unknown> | null = null;
	try { input = await request.json(); } catch { /* checked below */ }
	return posts ? setHidden(env, admin.owner_id, input) : setRole(env, input);
}

const publicPerson = (p: Person) => ({ username: p.username, nickname: p.nickname, role: p.role, removedAt: p.staff_removed_at });

async function list(env: Env): Promise<Response> {
	const { results } = await env.DB.prepare(
		`SELECT * FROM users WHERE role <> 'user' OR staff_removed_at IS NOT NULL ORDER BY role, staff_removed_at DESC, username`,
	).all<Person>();
	return json(results.map(publicPerson));
}

async function setRole(env: Env, input: Record<string, unknown> | null): Promise<Response> {
	const username = typeof input?.username === "string" ? input.username.trim() : "";
	if (!username || typeof input?.staff !== "boolean") return error(400, "Invalid username or staff");
	const changed = await env.DB.prepare(
		input.staff
			? `UPDATE users SET role = 'staff', staff_removed_at = NULL WHERE username = ?1 AND role <> 'admin' RETURNING *`
			: `UPDATE users SET role = 'user', staff_removed_at = unixepoch() WHERE username = ?1 AND role = 'staff' RETURNING *`,
	).bind(username).first<Person>();
	if (changed) return json(publicPerson(changed));
	const role = (await env.DB.prepare(`SELECT role FROM users WHERE username = ?1`).bind(username).first<{ role: string }>())?.role;
	if (!role) return error(404, "No such account", "user_not_found");
	return role === "admin" ? error(403, "An admin can't be changed here", "is_admin") : error(409, "Not staff", "not_staff");
}

/** Someone who is staff, or was until the admin removed them. */
function member(env: Env, username: unknown): Promise<Person | null> {
	return env.DB.prepare(`SELECT * FROM users WHERE username = ?1 AND (role = 'staff' OR staff_removed_at IS NOT NULL)`)
		.bind(typeof username === "string" ? username : "").first<Person>();
}

async function history(env: Env, username: string | null): Promise<Response> {
	const person = await member(env, username);
	if (!person) return error(404, "Not staff or former staff", "not_staff");
	const { results: events } = await env.DB.prepare(
		`SELECT id, hidden, created_at, title, organizer, description, as_staff FROM user_events
		  WHERE owner_id = ?1 AND (hidden = 0 OR hidden_by IS NOT NULL) ORDER BY created_at DESC LIMIT 1000`,
	).bind(person.owner_id).all<{ id: number; hidden: number; created_at: number; title: string; organizer: string; description: string; as_staff: number }>();
	const posts = [
		...(await postsBy(env, person.owner_id)).map((p) => ({
			type: p.type, id: p.id, version: p.version, nickname: p.nickname, title: p.title, body: p.body,
			thread: p.thread, board: p.board, placeId: p.place, staff: p.staff === 1, hidden: p.hidden === 1,
		})),
		...events.map((e) => ({
			type: "event", id: e.id, version: e.created_at, nickname: person.nickname, title: e.title,
			body: `主催：${e.organizer}\n${e.description}`.trim(), thread: null, board: null, placeId: `user-event-${e.id}`,
			staff: e.as_staff === 1, hidden: e.hidden === 1,
		})),
	].sort((a, b) => b.version - a.version);
	return json({ ...publicPerson(person), posts });
}

async function setHidden(env: Env, admin: string, input: Record<string, unknown> | null): Promise<Response> {
	const person = await member(env, input?.username);
	if (!person) return error(404, "Not staff or former staff", "not_staff");
	const type = String(input?.type), id = Number(input?.id), version = Number(input?.version), hidden = input?.hidden;
	if (!Number.isInteger(id) || !Number.isInteger(version) || typeof hidden !== "boolean") return error(400, "Invalid post");

	if (type === "event") {
		const changed = await env.DB.prepare(
			hidden
				? `UPDATE user_events SET hidden = 1, hidden_by = ?3 WHERE id = ?1 AND owner_id = ?2 AND hidden = 0`
				: `UPDATE user_events SET hidden = 0, hidden_by = NULL WHERE id = ?1 AND owner_id = ?2 AND hidden = 1 AND hidden_by IS NOT NULL AND ?3 <> ''`,
		).bind(id, person.owner_id, admin).run();
		return changed.meta.changes ? json({ hidden }) : error(409, "The post changed", "post_changed");
	}
	// The post must be one of this person's
	const post = (await postsBy(env, person.owner_id)).find((p) => p.type === type && p.id === id);
	if (!post || post.version !== version || (post.hidden === 1) === hidden) return error(409, "The post changed", "post_changed");
	return hidden ? hideUnreported(env, admin, type, id, version) : settle(env, admin, type, id, version, "restore");
}
