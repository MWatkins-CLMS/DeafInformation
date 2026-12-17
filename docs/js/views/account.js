// ログイン / 新規登録 / アカウント pages. Accounts use a user name and password (no email address).
// Signing up keeps what this browser already rated or posted; signed in, the same account works on any device.

import { h, mount, statusBanner } from "../ui.js";
import { auth, currentUser, ApiError } from "../api.js";
import { myClaims } from "./claim.js";
import { staffNav } from "./staff.js";

const errMsg = (e) => (e instanceof ApiError ? e.message : "エラーが起きました。");

/** Password box with a 「パスワードを表示」 checkbox under it. */
function passwordField(id, autocomplete) {
	const input = h("input", { id, type: "password", autocomplete, maxlength: 128, required: true });
	const show = h("input", { type: "checkbox", onchange: () => { input.type = show.checked ? "text" : "password"; } });
	return { input, el: h("div", {}, input, h("label", { class: "check small" }, show, " パスワードを表示")) };
}

/** Where to go after signing in: back to the page that asked for it, or アカウント. */
const after = (next) => (next?.startsWith("#/") ? next : "#/account");
const withNext = (path, next) => (next ? `${path}?next=${encodeURIComponent(next)}` : path);

export function loginPage(next) {
	if (currentUser()) return accountPage();
	const user = h("input", { id: "login-user", autocomplete: "username", maxlength: 20, required: true, autocapitalize: "none", spellcheck: "false" });
	const pass = passwordField("login-pass", "current-password");
	const status = statusBanner();
	const submit = h("button", { class: "btn primary", type: "submit" }, "ログイン");

	return h("div", { class: "section", style: "max-width:520px" },
		h("form", {
			class: "form card",
			onsubmit: async (e) => {
				e.preventDefault();
				submit.disabled = true;
				try {
					await auth.login(user.value.trim(), pass.input.value);
					location.hash = after(next);
				} catch (err) { status.show(errMsg(err)); }
				finally { submit.disabled = false; }
			},
		},
			h("h2", { style: "margin-top:0" }, "ログイン"),
			h("label", { for: "login-user" }, "ユーザー名"), user,
			h("label", { for: "login-pass" }, "パスワード"), pass.el,
			status, h("div", { style: "height:10px" }), submit),
		h("p", {}, h("a", { href: withNext("#/signup", next) }, "アカウントを持っていない方はこちら（新規登録）")),
		h("p", { class: "muted small" }, "パスワードを忘れた場合、今のところ再設定はできません。新しいアカウントを作ってください。"));
}

export function signupPage(next) {
	if (currentUser()) return accountPage();
	const user = h("input", { id: "su-user", autocomplete: "username", maxlength: 20, required: true, pattern: "[A-Za-z0-9_]{3,20}", autocapitalize: "none", spellcheck: "false", "aria-describedby": "su-user-hint" });
	const nick = h("input", { id: "su-nick", maxlength: 30, required: true, placeholder: "例：たろう", "aria-describedby": "su-nick-hint" });
	const pass = passwordField("su-pass", "new-password");
	const pass2 = passwordField("su-pass2", "new-password");
	const status = statusBanner();
	const submit = h("button", { class: "btn primary", type: "submit" }, "アカウントを作る");

	return h("div", { class: "section", style: "max-width:560px" },
		h("div", { class: "notice" },
			h("strong", {}, "アカウントについて"),
			h("ul", { class: "small", style: "margin:4px 0;padding-left:20px" },
				h("li", {}, "メールアドレスは使いません。ユーザー名とパスワードだけで作れます。"),
				h("li", {}, "星の評価や口コミには、アカウントが必要です。ほかのパソコンやスマホ、アプリでも、同じアカウントを使えます。"),
				h("li", {}, "このブラウザでつけた評価や投稿は、アカウントに引き継がれます。"),
				h("li", {}, "パスワードを忘れると元に戻せません。忘れないように保管してください。"))),
		h("form", {
			class: "form card",
			onsubmit: async (e) => {
				e.preventDefault();
				const u = user.value.trim(), n = nick.value.trim(), p = pass.input.value;
				const problem = !/^[A-Za-z0-9_]{3,20}$/.test(u) ? "ユーザー名は、半角の英数字と「_」で3〜20文字にしてください。"
					: !n ? "ニックネームを入力してください。"
					: p.length < 8 ? "パスワードは8文字以上にしてください。"
					: p !== pass2.input.value ? "確認用のパスワードが一致しません。" : null;
				if (problem) { status.show(problem); return; }
				submit.disabled = true;
				try {
					await auth.signup(u, p, n);
					location.hash = after(next);
				} catch (err) { status.show(errMsg(err)); }
				finally { submit.disabled = false; }
			},
		},
			h("h2", { style: "margin-top:0" }, "アカウントを作る"),
			h("label", { for: "su-user" }, "ユーザー名"), user,
			h("div", { id: "su-user-hint", class: "muted small" }, "ログインに使います。半角の英数字と「_」で3〜20文字。ほかの人には表示されません。"),
			h("label", { for: "su-nick" }, "ニックネーム"), nick,
			h("div", { id: "su-nick-hint", class: "muted small" }, "「困っている」の投稿に表示される名前です。本名や、マノリンクの運営者とまちがえられる名前は使わないでください。"),
			h("label", { for: "su-pass" }, "パスワード（8文字以上）"), pass.el,
			h("label", { for: "su-pass2" }, "パスワード（確認のため、もう一度）"), pass2.el,
			status, h("div", { style: "height:10px" }), submit),
		h("p", {}, h("a", { href: withNext("#/login", next) }, "すでにアカウントを持っている方はこちら（ログイン）")));
}

export function accountPage() {
	const me = currentUser();
	if (!me) {
		return h("div", { class: "section", style: "max-width:560px" },
			h("p", {}, "ログインしていません。"),
			h("p", {}, h("a", { class: "btn primary", href: "#/login" }, "ログイン"), " ", h("a", { class: "btn outline", href: "#/signup" }, "新規登録")));
	}

	const status = statusBanner();
	const delPass = passwordField("del-pass", "current-password");
	const delStatus = statusBanner();
	const delButton = h("button", { class: "btn danger", type: "submit" }, "アカウントを削除する");
	const body = h("div", {});
	const claimsEl = h("div", {});
	myClaims().then((el) => { if (el) claimsEl.append(el); }, () => { /* shown on each place's page too */ });

	mount(body,
		h("div", { class: "card" },
			h("h2", { style: "margin-top:0" }, `${me.nickname} さん`),
			h("p", { class: "small" }, "ログイン中です。評価や「困っている」の投稿は、このアカウントに保存されます。"),
			h("dl", { class: "account-info" },
				h("dt", {}, "ユーザー名"), h("dd", {}, me.username),
				h("dt", {}, "ニックネーム"), h("dd", {}, me.nickname)),
			status,
			h("button", {
				class: "btn primary", type: "button",
				onclick: async () => { await auth.logout(); location.hash = "#/"; },
			}, "ログアウト")),
		me.staff ? h("div", { class: "card", style: "margin-top:16px" }, h("h2", { style: "margin-top:0" }, me.admin ? "管理者用" : "スタッフ用"), staffNav()) : null,
		claimsEl,
		h("details", { class: "card", style: "margin-top:16px" },
			h("summary", {}, "アカウントを削除する"),
			h("form", {
				class: "form",
				onsubmit: async (e) => {
					e.preventDefault();
					if (!confirm("アカウントを削除します。元に戻せません。よろしいですか？")) return;
					delButton.disabled = true;
					try {
						await auth.deleteAccount(delPass.input.value);
						alert("アカウントを削除しました。");
						location.hash = "#/";
					} catch (err) {
						delStatus.show(err instanceof ApiError && err.code === "bad_password" ? "パスワードが違います。" : errMsg(err));
					} finally { delButton.disabled = false; }
				},
			},
				h("p", { class: "small" }, "削除すると、このアカウントにはログインできなくなります。これまでの投稿はニックネームのまま残りますが、あなたのものとして削除や編集はできなくなります。公式プロフィールを持っている場合は、公式の表示、公式メッセージ、口コミへの返信が消えます。"),
				h("label", { for: "del-pass" }, "確認のため、パスワードを入力してください"), delPass.el,
				delStatus, h("div", { style: "height:10px" }), delButton)));

	return h("div", { class: "section", style: "max-width:560px" }, body);
}
