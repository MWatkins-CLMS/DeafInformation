// ログイン / 新規登録 / アカウント pages. Accounts use a user name and password. An email address is optional, for
// warnings when someone guesses the password wrong 5 times. Until the server can send emails, the boxes say so.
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

let turnstileScript;
/** Loads Cloudflare's bot check, only on the sign-up page. */
const loadTurnstile = () => turnstileScript ??= new Promise((resolve, reject) => {
	const script = h("script", { src: "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit", async: true });
	script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("turnstile")));
	script.onerror = () => { turnstileScript = undefined; script.remove(); reject(new Error("turnstile")); };
	document.head.append(script);
});

/** Shown by the email boxes until the server is set up to send emails (ratings-api/README.md, Emails). */
const emailNotReady = () => h("p", { class: "small" }, h("strong", {}, "準備中："), "まだメールを送れないため、今は登録できません。");

/** Where to go after signing in: back to the page that asked for it, or アカウント. */
const after = (next) => (next?.startsWith("#/") ? next : "#/account");
const withNext = (path, next) => (next ? `${path}?next=${encodeURIComponent(next)}` : path);

export function loginPage(next, unlock) {
	if (currentUser()) return accountPage();
	const user = h("input", { id: "login-user", autocomplete: "username", maxlength: 20, required: true, autocapitalize: "none", spellcheck: "false" });
	const pass = passwordField("login-pass", "current-password");
	const status = statusBanner();
	const submit = h("button", { class: "btn primary", type: "submit" }, "ログイン");

	return h("div", { class: "section", style: "max-width:520px" },
		unlock ? h("div", { class: "notice" },
			h("strong", {}, "お知らせのメールから開きました"),
			h("p", { class: "small", style: "margin:4px 0" }, "ログインを止めている間でも、このページからログインできます。ユーザー名とパスワードを入力してください。")) : null,
		h("form", {
			class: "form card",
			onsubmit: async (e) => {
				e.preventDefault();
				submit.disabled = true;
				try {
					await auth.login(user.value.trim(), pass.input.value, unlock);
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
	const email = h("input", { id: "su-email", type: "email", autocomplete: "email", maxlength: 254, "aria-describedby": "su-email-hint" });
	const emailNote = h("div", {});
	const emailEl = h("div", {},
		h("label", { for: "su-email" }, "メールアドレス（なくても作れます）"), email,
		h("div", { id: "su-email-hint", class: "muted small" }, "だれかがパスワードを5回まちがえたときに、お知らせを送ります。ほかの人には表示されません。"),
		emailNote);
	// The bot check: a token arrives by itself, sometimes after ticking a box. It works once, so it is renewed after each try.
	const checkEl = h("div", { style: "margin-top:12px" });
	let check; // { turnstile, id } once shown
	let checkNeeded = false;
	const checkProblem = () => mount(checkEl, h("p", { class: "small" }, "人による操作かどうかの確認を読み込めませんでした。ページを読み込み直してください。広告を止める機能を使っている場合は、このサイトでは切ってください。"));
	auth.options().then(async ({ email: canAdd, checkKey }) => {
		if (!canAdd) emailNote.append(emailNotReady());
		if (!checkKey) return;
		checkNeeded = true;
		const turnstile = await loadTurnstile();
		const box = h("div", {});
		mount(checkEl, box);
		const id = turnstile.render(box, {
			sitekey: checkKey, action: "signup", language: "ja", size: "flexible",
			theme: document.documentElement.dataset.theme === "light" ? "light" : "dark",
		});
		check = { turnstile, id };
	}).catch(checkProblem);
	const status = statusBanner();
	const submit = h("button", { class: "btn primary", type: "submit" }, "アカウントを作る");

	return h("div", { class: "section", style: "max-width:560px" },
		h("div", { class: "notice" },
			h("strong", {}, "アカウントについて"),
			h("ul", { class: "small", style: "margin:4px 0;padding-left:20px" },
				h("li", {}, "メールアドレスがなくても、ユーザー名とパスワードだけで作れます。"),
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
				const token = check?.turnstile.getResponse(check.id);
				if (checkNeeded && !token) { status.show("人による操作かどうかを確認しています。下の確認が終わってから、もう一度押してください。"); return; }
				submit.disabled = true;
				try {
					const { emailSent } = await auth.signup(u, p, n, email.value.trim(), token);
					if (emailSent === true) alert("アカウントを作りました。確認のメールを送ったので、メールのリンクを開いてください。");
					if (emailSent === undefined && email.value.trim()) alert("アカウントを作りました。まだメールを送れないため、メールアドレスは登録していません。");
					if (emailSent === false) alert("アカウントを作りました。確認のメールは送れませんでした。「アカウント」のページから、もう一度登録してください。");
					location.hash = after(next);
				} catch (err) {
					status.show(errMsg(err));
					check?.turnstile.reset(check.id);
				} finally { submit.disabled = false; }
			},
		},
			h("h2", { style: "margin-top:0" }, "アカウントを作る"),
			h("label", { for: "su-user" }, "ユーザー名"), user,
			h("div", { id: "su-user-hint", class: "muted small" }, "ログインに使います。半角の英数字と「_」で3〜20文字。ほかの人には表示されません。"),
			h("label", { for: "su-nick" }, "ニックネーム"), nick,
			h("div", { id: "su-nick-hint", class: "muted small" }, "「困っている」の投稿に表示される名前です。本名や、マノリンクの運営者とまちがえられる名前は使わないでください。"),
			h("label", { for: "su-pass" }, "パスワード（8文字以上）"), pass.el,
			h("label", { for: "su-pass2" }, "パスワード（確認のため、もう一度）"), pass2.el,
			emailEl,
			checkEl,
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
	const emailEl = h("div", {});
	emailCard().then((el) => emailEl.append(el), () => { /* can't load it now: leave it out */ });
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
		emailEl,
		passwordCard(me.username),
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

/** username goes into a hidden box, so that password managers update the right account. */
function passwordCard(username) {
	const now = passwordField("pw-now", "current-password");
	const next = passwordField("pw-new", "new-password");
	const again = passwordField("pw-again", "new-password");
	const status = statusBanner();
	const done = h("p", { role: "status" });
	const submit = h("button", { class: "btn primary", type: "submit" }, "パスワードを変更する");
	return h("details", { class: "card", style: "margin-top:16px" },
		h("summary", {}, "パスワードを変更する"),
		h("form", {
			class: "form", novalidate: true,
			onsubmit: async (e) => {
				e.preventDefault();
				mount(done);
				const problem = !now.input.value ? "今のパスワードを入力してください。"
					: next.input.value.length < 8 ? "新しいパスワードは8文字以上にしてください。"
					: next.input.value !== again.input.value ? "確認用のパスワードが一致しません。" : null;
				status.show(problem);
				if (problem) return;
				submit.disabled = true;
				try {
					await auth.changePassword(now.input.value, next.input.value);
					for (const f of [now, next, again]) f.input.value = "";
					mount(done, h("strong", {}, "パスワードを変更しました。"), " ほかの端末やアプリでは、新しいパスワードでもう一度ログインしてください。");
				} catch (err) { status.show(errMsg(err)); }
				finally { submit.disabled = false; }
			},
		},
			h("p", { class: "small" }, "変更すると、この端末のほかは、すべてログアウトします。"),
			h("input", { type: "text", autocomplete: "username", value: username, hidden: true, readonly: true }),
			h("label", { for: "pw-now" }, "今のパスワード"), now.el,
			h("label", { for: "pw-new" }, "新しいパスワード（8文字以上）"), next.el,
			h("label", { for: "pw-again" }, "新しいパスワード（確認のため、もう一度）"), again.el,
			status, done, h("div", { style: "height:10px" }), submit));
}

/** Adding, changing or removing the address for warnings. */
async function emailCard() {
	const [{ email: canAdd }, saved] = await Promise.all([auth.options(), auth.email()]);
	const card = h("div", { class: "card", style: "margin-top:16px" });

	const show = ({ address, pending }, message) => {
		const email = h("input", { id: "em-address", type: "email", autocomplete: "email", maxlength: 254, required: true });
		const pass = passwordField("em-pass", "current-password");
		const status = statusBanner();
		const save = h("button", { class: "btn primary", type: "submit" }, "確認のメールを送る");
		const remove = h("button", { class: "btn outline", type: "button" }, "メールアドレスを消す");
		const run = async (work) => {
			save.disabled = remove.disabled = true;
			try { await work(); } catch (err) { status.show(errMsg(err)); }
			finally { save.disabled = remove.disabled = false; }
		};
		remove.onclick = () => {
			if (!pass.input.value) { status.show("パスワードを入力してください。"); return; }
			if (confirm("メールアドレスを消します。お知らせのメールは届かなくなります。よろしいですか？")) {
				run(async () => show(await auth.removeEmail(pass.input.value), "メールアドレスを消しました。"));
			}
		};

		mount(card,
			h("h2", { style: "margin-top:0" }, "メールアドレス（お知らせ用）"),
			h("p", { class: "small" }, "だれかがパスワードを5回まちがえると、そのユーザー名でのログインを15分間止めます。メールアドレスを登録しておくと、お知らせが届き、メールのリンクからすぐにログインできます。"),
			message ? h("p", { role: "status" }, h("strong", {}, message)) : null,
			h("dl", { class: "account-info" },
				h("dt", {}, "登録済み"), h("dd", { "data-no-furigana": "" }, address ?? "なし"),
				pending ? h("dt", {}, "確認待ち") : null, pending ? h("dd", { "data-no-furigana": "" }, pending) : null),
			pending ? h("p", { class: "small" }, "確認待ちのメールアドレスは、届いたメールのリンクを開くと登録されます（24時間以内）。届かないときは、迷惑メールのフォルダーも見てください。") : null,
			h("form", {
				class: "form",
				onsubmit: (e) => {
					e.preventDefault();
					run(async () => show(await auth.setEmail(email.value.trim(), pass.input.value), "確認のメールを送りました。"));
				},
			},
				canAdd ? null : emailNotReady(),
				h("label", { for: "em-address" }, address ? "新しいメールアドレス" : "メールアドレス"), email,
				h("label", { for: "em-pass" }, "確認のため、パスワードを入力してください"), pass.el,
				status, h("div", { style: "height:10px" }),
				save, " ", address || pending ? remove : null));
	};
	show(saved);
	return card;
}

/** From the link in the confirmation email. A button, because some mail programs open links by themselves. */
export function confirmEmailPage(token) {
	const status = statusBanner();
	const button = h("button", { class: "btn primary", type: "button" }, "このメールアドレスを登録する");
	const body = h("div", { class: "card" },
		h("p", { style: "margin-top:0" }, "マノリンクからのお知らせを、このメールアドレスで受け取ります。"), status, button);
	button.onclick = async () => {
		button.disabled = true;
		try {
			await auth.confirmEmail(token ?? "");
			mount(body, h("p", { style: "margin-top:0" }, h("strong", {}, "メールアドレスを登録しました。")),
				h("p", {}, h("a", { class: "btn primary", href: "#/account" }, "アカウントのページへ")));
		} catch (err) {
			status.show(errMsg(err));
			button.disabled = false;
		}
	};
	return h("div", { class: "section", style: "max-width:560px" }, body);
}
