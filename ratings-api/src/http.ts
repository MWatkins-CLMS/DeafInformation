/** Shared bits used by both the ratings and forum handlers. */

export interface Env {
	DB: D1Database;
}

/** The anonymous device IDs the app generates are standard UUIDs. */
export const DEVICE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function json(data: unknown, status = 200): Response {
	return new Response(JSON.stringify(data), {
		status,
		headers: { "content-type": "application/json; charset=utf-8" },
	});
}

/** code (optional) is a stable word the client can check, e.g. "username_taken". */
export function error(status: number, message: string, code?: string): Response {
	return json(code ? { error: message, code } : { error: message }, status);
}
