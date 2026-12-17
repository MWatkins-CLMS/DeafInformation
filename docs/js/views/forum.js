// 困っている: question-and-answer forum (same server and rules as the app's forum).

import { h, mount, statusBanner, chipRow, timeAgo, staffMark } from "../ui.js";
import { staffChoice } from "./staff.js";
import { forum, savedNickname, ApiError } from "../api.js";
import { DATA } from "../data.js";
import { saveButton } from "./place.js";
import { markSeen } from "../saved.js";

const CATS = DATA.forumCategories;
const catLabel = (key) => CATS.find((c) => c.key === key)?.label ?? "その他";
const REPORT_REASONS = ["個人がわかる情報が書かれている", "嫌がらせ・差別的な内容", "宣伝・スパム", "その他"];
const meta = (p) => [p.nickname, " ", staffMark(p), `・${timeAgo(p.createdAt)}` + (p.mine ? "（あなた）" : "")];
const errMsg = (e) => (e instanceof ApiError ? e.message : "エラーが起きました。");

// ---------- Question list ----------
export function forumListPage(initialSearch) {
	let category = null; // null = all
	let sort = "new";
	const status = statusBanner();
	const list = h("div", { "aria-live": "polite" });
	const search = h("input", { class: "search", type: "search", placeholder: "キーワードで探す（例：筆談、通訳、面接）", "aria-label": "キーワードで探す", value: initialSearch ?? "" });
	const searchForm = h("form", { role: "search", onsubmit: (e) => { e.preventDefault(); load(); } }, search);

	const catChips = chipRow([{ key: "", label: "すべて" }, ...CATS], (k) => k === (category ?? ""), (k) => { category = k || null; catChips.refresh(); load(); }, "カテゴリー");
	const sortChips = chipRow([{ key: "new", label: "新着順" }, { key: "helpful", label: "役に立った順" }, { key: "unanswered", label: "回答募集中" }],
		(k) => k === sort, (k) => { sort = k; sortChips.refresh(); load(); }, "並び順");

	async function load() {
		try {
			const qs = await forum.list({ category, search: search.value, sort });
			status.show(null);
			const filtered = search.value.trim() || category || sort !== "new";
			mount(list, qs.length ? qs.map(row) : h("p", { class: "empty" }, filtered ? "条件に合う質問はありません。" : "まだ質問がありません。最初の質問をしてみましょう。"));
		} catch (e) { status.show(errMsg(e)); }
	}

	function row(q) {
		return h("a", { class: "card", href: `#/trouble/q/${q.id}`, style: "display:block;color:inherit;text-decoration:none" },
			h("div", { style: "display:flex;gap:6px;align-items:center" },
				h("span", { class: "accent small" }, catLabel(q.category)), q.solved ? h("span", { class: "badge green" }, "解決済み") : null),
			h("h3", {}, q.title),
			h("p", { class: "small", style: "margin:2px 0;color:var(--text-2)" }, q.excerpt),
			h("div", { class: "q-meta" },
				h("span", { class: q.answerCount ? "" : "unanswered", style: "font-weight:bold" }, q.answerCount ? `回答 ${q.answerCount}件` : "回答はまだありません"),
				h("span", {}, `役に立った ${q.helpfulCount}`),
				h("span", { class: "muted" }, meta(q))));
	}

	load();
	return h("div", {},
		h("div", { class: "intro" },
			h("div", {}, h("h2", {}, "困っていることを相談しよう"), h("div", { class: "small" }, "差別やバリア、手続きの悩みなど。同じ経験をしたろう者が答えてくれます。")),
			h("a", { class: "btn primary", href: "#/trouble/ask" }, "＋ 質問する")),
		h("div", { class: "section" }, searchForm,
			h("h4", { style: "margin:10px 0 2px" }, "カテゴリー"), catChips.el, sortChips.el, status),
		list);
}

// ---------- One question ----------
export function questionPage(id) {
	const status = statusBanner();
	const body = h("div", {});
	const page = h("div", { class: "section", style: "max-width:900px" }, status, body);
	let busy = false;

	async function load() {
		try {
			const data = await forum.get(id);
			status.show(null);
			draw(data);
		} catch (e) { status.show(errMsg(e)); }
	}

	async function act(fn) {
		if (busy) return false;
		busy = true;
		try { await fn(); await load(); return true; } catch (e) { status.show(errMsg(e)); return false; } finally { busy = false; }
	}

	function actions(type, post, extra = []) {
		return h("div", { class: "post-actions" },
			h("button", { class: "chip", type: "button", "aria-pressed": String(post.votedByMe), onclick: () => act(() => forum.vote(type, post.id)) },
				`${post.votedByMe ? "✓ " : ""}役に立った ${post.helpfulCount}`),
			...extra,
			h("button", { class: "chip", type: "button", onclick: () => report(type, post.id) }, "通報"));
	}

	function draw({ question: q, answers }) {
		if (q.board === "community") { location.replace(`#/community/t/${q.id}`); return; } // a コミュニティ post
		markSeen("trouble", q.id, answers.length);
		const nick = h("input", { value: savedNickname.get(), maxlength: 30, placeholder: "ニックネーム", "aria-label": "ニックネーム" });
		const asStaff = staffChoice();
		const text = h("textarea", { maxlength: 5000, placeholder: "回答を書く", "aria-label": "回答" });
		const formStatus = statusBanner();
		const submit = h("button", { class: "btn primary", type: "submit" }, "回答を投稿する");

		mount(body,
			h("div", { style: "display:flex;gap:6px;align-items:center" },
				h("span", { class: "accent small" }, catLabel(q.category)), q.acceptedAnswerId ? h("span", { class: "badge green" }, "解決済み") : null),
			h("h2", { style: "margin:4px 0;font-size:var(--fs-large)" }, q.title),
			h("div", { class: "muted small" }, meta(q)),
			saveButton({ kind: "trouble", id: q.id, title: q.title, href: `#/trouble/q/${q.id}`, sub: catLabel(q.category), seen: answers.length }),
			h("p", { class: "prewrap" }, q.body),
			actions("question", q, q.mine ? [h("button", {
				class: "chip", type: "button",
				onclick: async () => { if (confirm("この質問と、ついた回答が見えなくなります。削除しますか？")) { try { await forum.deleteQuestion(q.id); location.hash = "#/trouble"; } catch (e) { status.show(errMsg(e)); } } },
			}, "この質問を削除")] : []),
			h("hr", { style: "border:0;border-top:1px solid var(--divider);margin:16px 0" }),
			h("h3", {}, answers.length ? `回答 ${answers.length}件` : "まだ回答はありません"),
			answers.map((a) => h("article", { class: `card answer${a.accepted ? " accepted" : ""}`, style: "margin:10px 0" },
				a.accepted ? h("div", { class: "solved-label" }, "✓ この回答で解決しました") : null,
				h("p", { class: "prewrap", style: "margin:4px 0" }, a.body),
				h("div", { class: "muted small" }, meta(a)),
				actions("answer", a, [
					q.mine ? h("button", { class: "chip", type: "button", onclick: () => act(() => forum.accept(q.id, a.accepted ? null : a.id)) }, a.accepted ? "解決の印を外す" : "これで解決した") : null,
					a.mine ? h("button", { class: "chip", type: "button", onclick: () => confirm("この回答を削除しますか？") && act(() => forum.deleteAnswer(a.id)) }, "削除") : null,
				].filter(Boolean)))),
			h("form", {
				class: "form", style: "margin-top:20px",
				onsubmit: async (e) => {
					e.preventDefault();
					const n = nick.value.trim(), b = text.value.trim();
					if (!n || !b) { formStatus.show(!n ? "ニックネームを入力してください。" : "回答を入力してください。"); return; }
					submit.disabled = true;
					try { await forum.answer(q.id, n, b, asStaff.on()); savedNickname.set(n); await load(); }
					catch (err) { formStatus.show(errMsg(err)); }
					finally { submit.disabled = false; }
				},
			},
				h("h3", {}, "回答する"),
				h("p", { class: "notice-text small" }, "あなたの経験や、うまくいった方法を教えてください。個人がわかる情報は書かないでください。"),
				nick, asStaff.el, h("div", { style: "height:8px" }), text, formStatus, h("div", { style: "height:8px" }), submit));
	}

	function report(type, targetId) {
		const dialog = h("dialog", {},
			h("form", { method: "dialog" },
				h("h3", { style: "margin-top:0" }, "通報する理由"),
				REPORT_REASONS.map((r, i) => h("label", { style: "display:block;margin:6px 0" }, h("input", { type: "radio", name: "reason", value: r, required: true, checked: i === 0 }), " ", r)),
				h("div", { style: "display:flex;gap:8px;justify-content:flex-end;margin-top:12px" },
					h("button", { class: "chip", value: "cancel", formnovalidate: true }, "やめる"),
					h("button", { class: "btn primary", value: "ok" }, "通報する"))));
		dialog.addEventListener("close", async () => {
			const reason = dialog.querySelector("input[name=reason]:checked")?.value;
			dialog.remove();
			if (dialog.returnValue === "ok" && reason && await act(() => forum.report(type, targetId, reason)))
				alert("通報しました。ご協力ありがとうございます。マノリンクのスタッフが内容を確認して、非表示にするかどうかを決めます。");
		});
		document.body.append(dialog);
		dialog.showModal();
	}

	load();
	return page;
}

// ---------- Ask a question ----------
export function askPage() {
	const nick = h("input", { id: "ask-nick", value: savedNickname.get(), maxlength: 30, placeholder: "例：たろう" });
	const asStaff = staffChoice();
	const cat = h("select", { id: "ask-cat" }, h("option", { value: "" }, "選んでください"), CATS.map((c) => h("option", { value: c.key }, c.label)));
	const title = h("input", { id: "ask-title", maxlength: 120, placeholder: "例：職場の会議で筆談を断られました" });
	const text = h("textarea", { id: "ask-body", maxlength: 5000, placeholder: "どんなことがあったか、何を試したか、どうなってほしいかを書くと、答えてもらいやすくなります。" });
	const status = statusBanner();
	const submit = h("button", { class: "btn primary", type: "submit", style: "margin-top:14px" }, "質問を投稿する");

	return h("div", { class: "section", style: "max-width:800px" },
		h("div", { class: "notice" },
			h("strong", {}, "投稿する前に"),
			h("ul", { class: "small", style: "margin:4px 0;padding-left:20px" },
				h("li", {}, "本名、住所、電話番号、勤務先や学校の名前など、あなたや他の人がわかる情報は書かないでください。"),
				h("li", {}, "質問はだれでも読めます。ニックネームだけが表示されます。"),
				h("li", {}, "ほかの人を傷つける書き込みは、スタッフが確認して非表示にします。"))),
		h("form", {
			class: "form",
			onsubmit: async (e) => {
				e.preventDefault();
				const n = nick.value.trim(), c = cat.value, t = title.value.trim(), b = text.value.trim();
				const problem = !n ? "ニックネームを入力してください。" : !c ? "カテゴリーを選んでください。" : !t ? "タイトルを入力してください。" : !b ? "くわしい内容を入力してください。" : null;
				if (problem) { status.show(problem); return; }
				submit.disabled = true;
				try {
					const { id } = await forum.ask(n, c, t, b, undefined, asStaff.on());
					savedNickname.set(n);
					location.replace(`#/trouble/q/${id}`); // replace, so "back" returns to the list, not this form
				} catch (err) { status.show(errMsg(err)); }
				finally { submit.disabled = false; }
			},
		},
			h("label", { for: "ask-nick" }, "ニックネーム"), nick, asStaff.el,
			h("label", { for: "ask-cat" }, "カテゴリー"), cat,
			h("label", { for: "ask-title" }, "タイトル（何に困っていますか？）"), title,
			h("label", { for: "ask-body" }, "くわしい内容"), text,
			status, submit));
}
