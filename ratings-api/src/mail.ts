/**
 * Emails to account owners: confirming an address, the warning when their user name was blocked, and the notice that
 * the password was changed.
 * Sent through Resend (https://resend.com), from an address on a domain verified there.
 *
 * Off until both MAIL_FROM (wrangler.jsonc) and the secret MAIL_API_KEY are set. While off, the website doesn't
 * offer to add an address, and blocking a user name still works, without the warning.
 */

import type { Env } from "./http";

type Kind = "confirm" | "unlock" | "password";

/** The most emails of each kind to one address in 24 hours. */
const MAX_PER_ADDRESS = 3;
/** The most confirmation emails in 24 hours to everyone, so that fake sign-ups can't use up the sending quota. */
const MAX_CONFIRM_PER_DAY = 50;

export const mailReady = (env: Env): boolean => Boolean(env.MAIL_API_KEY && env.MAIL_FROM && env.SITE_URL);

/** Counts an email before it is sent. False: the limit is reached, don't send it. */
export async function reserveMail(env: Env, kind: Kind, email: string): Promise<boolean> {
	const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(email.toLowerCase()));
	const address = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
	const [, added] = await env.DB.batch([
		env.DB.prepare(`DELETE FROM mail_log WHERE at <= unixepoch() - 86400`),
		env.DB.prepare(
			`INSERT INTO mail_log (kind, address, at) SELECT ?1, ?2, unixepoch()
			  WHERE (SELECT COUNT(*) FROM mail_log WHERE kind = ?1 AND address = ?2) < ?3
			    AND (?1 <> 'confirm' OR (SELECT COUNT(*) FROM mail_log WHERE kind = 'confirm') < ?4)`,
		).bind(kind, address, MAX_PER_ADDRESS, MAX_CONFIRM_PER_DAY),
	]);
	return added.meta.changes > 0;
}

export function sendConfirm(env: Env, to: string, username: string, token: string): Promise<boolean> {
	return send(env, to, "【マノリンク】メールアドレスの確認", `マノリンクのアカウント「${username}」に、このメールアドレスを登録する手続きがありました。

登録するには、24時間以内に、次のリンクを開いてください。
${env.SITE_URL}#/confirm-email?token=${token}

心当たりがない場合は、何もしないでください。このメールアドレスは登録されません。`);
}

export function sendBlocked(env: Env, to: string, username: string, token: string, minutes: number): Promise<boolean> {
	return send(env, to, "【マノリンク】ログインを一時的に止めました", `マノリンクのアカウント「${username}」で、パスワードの間違いが5回続きました。
安全のため、このユーザー名でのログインを${minutes}分間止めています。
この5回の操作では、だれもログインできていません。

■ もう一度ログインしてください
次のリンクからは、止めている間でもログインできます（24時間有効）。
${env.SITE_URL}#/login?unlock=${token}
アプリを使っている方も、このリンクで一度ログインすると、アプリでもログインできるようになります。

■ 自分ではない場合
ほかの人が、あなたのアカウントに入ろうとした可能性があります。
パスワードは、だれにも教えないでください。マノリンクが、メールでパスワードを聞くことはありません。`);
}

export function sendPasswordChanged(env: Env, to: string, username: string): Promise<boolean> {
	return send(env, to, "【マノリンク】パスワードを変更しました", `マノリンクのアカウント「${username}」のパスワードが変更されました。
変更した端末のほかは、すべてログアウトしました。

自分で変更した場合は、何もしなくて大丈夫です。
心当たりがない場合は、ほかの人があなたのアカウントを使っている可能性があります。マノリンクのサイトの「お問い合わせ」からお知らせください。
${env.SITE_URL}#/policy/contact`);
}

/** True when the mail service accepted it. */
async function send(env: Env, to: string, subject: string, body: string): Promise<boolean> {
	const text = `${body}\n\n――――――――――\nマノリンク\n${env.SITE_URL}\nこのメールは送信専用です。返信しても届きません。`;
	const html = text
		.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
		.replace(/https?:\/\/\S+/g, (url) => `<a href="${url}">${url}</a>`)
		.replace(/\n/g, "<br>");
	try {
		const res = await fetch(env.MAIL_API_URL || "https://api.resend.com/emails", {
			method: "POST",
			headers: { Authorization: `Bearer ${env.MAIL_API_KEY}`, "Content-Type": "application/json" },
			body: JSON.stringify({ from: env.MAIL_FROM, to: [to], subject, text, html: `<div lang="ja">${html}</div>` }),
			signal: AbortSignal.timeout(10_000),
		});
		if (!res.ok) console.error("mail refused", res.status); // never log the address
		else await res.body?.cancel();
		return res.ok;
	} catch (e) {
		console.error("mail failed", e instanceof Error ? e.name : "unknown");
		return false;
	}
}
