/**
 * Keeps people and programs from making lots of accounts (which could fake the ratings):
 *  - at most MAX_PER_NETWORK new accounts a day from one network, and MAX_PER_DAY in all
 *  - a bot check, Cloudflare Turnstile, solved on the sign-up page (the app shows docs/app-check.html for it)
 *
 * The bot check is off until TURNSTILE_SITE_KEY is set (wrangler.jsonc). Once it is, sign-ups are refused unless the
 * check passes, also when the secret TURNSTILE_SECRET is missing, so a forgotten secret can't silently turn it off.
 */

import type { Env } from "./http";

/** Families, schools and phone networks share one address, so not too low. */
const MAX_PER_NETWORK = 5;
const MAX_PER_DAY = 200;

/** The public key the page needs to show the check, or null while it is off. */
export const checkKey = (env: Env): string | null => env.TURNSTILE_SITE_KEY || null;

/** True when the visitor passed the check (or it is off). Each token works once. */
export async function passedCheck(env: Env, request: Request, token: unknown): Promise<boolean> {
	if (!checkKey(env)) return true;
	const hostnames = (env.TURNSTILE_HOSTNAMES ?? "").split(",").map((s) => s.trim()).filter(Boolean);
	if (!env.TURNSTILE_SECRET || !hostnames.length) {
		console.error("bot check: TURNSTILE_SECRET or TURNSTILE_HOSTNAMES is missing");
		return false;
	}
	if (typeof token !== "string" || !token || token.length > 2048) return false;
	try {
		const form = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token });
		const ip = request.headers.get("CF-Connecting-IP");
		if (ip) form.set("remoteip", ip);
		const res = await fetch(env.TURNSTILE_VERIFY_URL || "https://challenges.cloudflare.com/turnstile/v0/siteverify", {
			method: "POST",
			body: form,
			signal: AbortSignal.timeout(10_000),
		});
		if (!res.ok) throw new Error(`siteverify ${res.status}`);
		const result = await res.json<{ success: boolean; action?: string; hostname?: string; "error-codes"?: string[] }>();
		if (result.success !== true) console.warn("bot check refused", result["error-codes"]);
		return result.success === true && result.action === "signup" && hostnames.includes(result.hostname ?? "");
	} catch (e) {
		console.error("bot check failed", e instanceof Error ? e.message : "unknown");
		return false;
	}
}

/** Counts a new account before it is made. Null: the limit is reached. Otherwise a function that takes it back. */
export async function reserveSignup(env: Env, request: Request): Promise<(() => Promise<unknown>) | null> {
	const network = await networkOf(request);
	const [, added] = await env.DB.batch([
		env.DB.prepare(`DELETE FROM signup_log WHERE at <= unixepoch() - 86400`),
		env.DB.prepare(
			`INSERT INTO signup_log (network, at) SELECT ?1, unixepoch()
			  WHERE (SELECT COUNT(*) FROM signup_log WHERE network = ?1) < ?2 AND (SELECT COUNT(*) FROM signup_log) < ?3`,
		).bind(network, MAX_PER_NETWORK, MAX_PER_DAY),
	]);
	if (added.meta.changes === 0) return null;
	const id = added.meta.last_row_id;
	return () => env.DB.prepare(`DELETE FROM signup_log WHERE rowid = ?1`).bind(id).run();
}

async function networkOf(request: Request): Promise<string> {
	const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
	const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`signup:${ip.includes(":") ? prefix64(ip) : ip}`));
	return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** One home or phone gets a whole IPv6 /64 and can change the rest at will. */
function prefix64(ip: string): string {
	const [head, tail] = ip.toLowerCase().split("::");
	const left = head ? head.split(":") : [];
	const right = tail ? tail.split(":") : [];
	const groups = tail === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right];
	return groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":");
}
