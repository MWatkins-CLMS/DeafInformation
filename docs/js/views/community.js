// コミュニティ (#/community): a place to share opinions and talk about topics — ろう文化, what the future may
// bring, suggestions and ideas. Separate from 困っている (questions about troubles) and イベント.
// Uses the forum API on its own board (board=community): topics (posts) with comments, いいね (the forum's
// 役に立った vote), reporting, and the same posting limits and staff checks of reported posts.
//   #/community            topics, with keyword / category / order
//   #/community/new        start a topic
//   #/community/t/<id>     one topic with its comments

import { h, mount, statusBanner, chipRow, timeAgo, staffMark } from "../ui.js";
import { staffChoice } from "./staff.js";
import { forum, savedNickname, ApiError } from "../api.js";
import { signSlot, signBackground } from "./sign.js";
import { saveButton } from "./place.js";
import { markSeen } from "../saved.js";

const BOARD = "community";
export const COMMUNITY_CATEGORIES = [
	{ key: "deaf-culture", label: "ろう文化" },
	{ key: "future", label: "これからの予想" },
	{ key: "suggestion", label: "提案・アイデア" },
	{ key: "opinion", label: "意見・話題" },
	{ key: "other", label: "その他" },
];
const catLabel = (key) => COMMUNITY_CATEGORIES.find((c) => c.key === key)?.label ?? "その他";
const REPORT_REASONS = ["個人がわかる情報が書かれている", "嫌がらせ・差別的な内容", "宣伝・スパム", "その他"];
const meta = (p) => [p.nickname, " ", staffMark(p), `・${timeAgo(p.createdAt)}` + (p.mine ? "（あなた）" : "")];
const errMsg = (e) => (e instanceof ApiError ? e.message : "エラーが起きました。");

// ---------- Topics ----------
export function communityPage(initialSearch) {
	let category = null;
	let sort = "new";
	const status = statusBanner();
	const list = h("div", { "aria-live": "polite" });
	const search = h("input", { class: "search", type: "search", placeholder: "キーワードで探す（例：手話言語条例、AI、字幕）", "aria-label": "話題をキーワードで探す", value: initialSearch ?? "" });
	const searchForm = h("form", { role: "search", onsubmit: (e) => { e.preventDefault(); load(); } }, search);
	const catChips = chipRow([{ key: "", label: "すべて" }, ...COMMUNITY_CATEGORIES], (k) => k === (category ?? ""), (k) => { category = k || null; catChips.refresh(); load(); }, "カテゴリー");
	const sortChips = chipRow([{ key: "new", label: "新着順" }, { key: "helpful", label: "いいねが多い順" }, { key: "unanswered", label: "コメント募集中" }],
		(k) => k === sort, (k) => { sort = k; sortChips.refresh(); load(); }, "並び順");

	async function load() {
		try {
			const topics = await forum.list({ board: BOARD, category, search: search.value, sort });
			status.show(null);
			const filtered = search.value.trim() || category || sort !== "new";
			mount(list, topics.length ? topics.map(row)
				: h("p", { class: "empty" }, filtered ? "条件に合う話題はありません。" : "まだ話題がありません。最初の話題を投稿してみましょう。"));
		} catch (e) { status.show(errMsg(e)); }
	}

	const row = (t) => h("a", { class: "card topic-row", href: `#/community/t/${t.id}` },
		h("span", { class: "accent small" }, catLabel(t.category)),
		h("h3", {}, t.title),
		h("p", { class: "small topic-excerpt" }, t.excerpt),
		h("div", { class: "q-meta" },
			h("span", { style: "font-weight:bold" }, t.answerCount ? `コメント ${t.answerCount}件` : "コメントはまだありません"),
			h("span", {}, `いいね ${t.helpfulCount}`),
			h("span", { class: "muted" }, meta(t))));

	load();
	return h("div", { "data-title": "コミュニティ" },
		signBackground(h("section", { class: "community-hero", "aria-labelledby": "community-title" },
			h("div", { class: "community-hero-text" },
				h("h2", { id: "community-title" }, "コミュニティ"),
				h("p", {}, "ろう文化のこと、これからの予想、こうなったらいいなという提案。意見や話題を、みんなで話し合いましょう。"),
				h("p", { class: "small" }, "困りごとの相談は「困っている」、イベントは「地図」へ。"),
				h("a", { class: "btn join", href: "#/community/new" }, "＋ 話題を投稿する"))), "page:#/community"),
		h("div", { class: "section" }, searchForm,
			h("h4", { style: "margin:10px 0 2px" }, "カテゴリー"), catChips.el, sortChips.el, status),
		list);
}

// ---------- Start a topic ----------
export function communityNewPage() {
	const nick = h("input", { id: "topic-nick", value: savedNickname.get(), maxlength: 30, placeholder: "例：たろう" });
	const asStaff = staffChoice();
	const cat = h("select", { id: "topic-cat" }, h("option", { value: "" }, "選んでください"), COMMUNITY_CATEGORIES.map((c) => h("option", { value: c.key }, c.label)));
	const title = h("input", { id: "topic-title", maxlength: 120, placeholder: "例：10年後、手話通訳はAIに変わると思いますか？" });
	const text = h("textarea", { id: "topic-body", maxlength: 5000, placeholder: "あなたの考えや、話し合いたいことを書いてください。理由や体験があると、話が広がります。" });
	const status = statusBanner();
	const submit = h("button", { class: "btn primary", type: "submit", style: "margin-top:14px" }, "話題を投稿する");

	return h("div", { class: "section", style: "max-width:800px", "data-title": "話題を投稿する" },
		h("div", { class: "notice" },
			h("strong", {}, "投稿する前に"),
			h("ul", { class: "small", style: "margin:4px 0;padding-left:20px" },
				h("li", {}, "ちがう意見も大切にして、相手を傷つける言い方はやめましょう。"),
				h("li", {}, "本名、住所、電話番号、勤務先や学校の名前など、あなたや他の人がわかる情報は書かないでください。"),
				h("li", {}, "話題はだれでも読めます。ニックネームだけが表示されます。"),
				h("li", {}, "困りごとの相談は「困っている」に投稿してください。"))),
		signSlot("text:community.rules", "投稿する前に"),
		h("form", {
			class: "form",
			onsubmit: async (e) => {
				e.preventDefault();
				const n = nick.value.trim(), c = cat.value, t = title.value.trim(), b = text.value.trim();
				const problem = !n ? "ニックネームを入力してください。" : !c ? "カテゴリーを選んでください。" : !t ? "タイトルを入力してください。" : !b ? "内容を入力してください。" : null;
				if (problem) { status.show(problem); return; }
				submit.disabled = true;
				try {
					const { id } = await forum.ask(n, c, t, b, BOARD, asStaff.on());
					savedNickname.set(n);
					location.replace(`#/community/t/${id}`);
				} catch (err) { status.show(errMsg(err)); }
				finally { submit.disabled = false; }
			},
		},
			h("label", { for: "topic-nick" }, "ニックネーム"), nick, asStaff.el,
			h("label", { for: "topic-cat" }, "カテゴリー"), cat,
			h("label", { for: "topic-title" }, "タイトル（何について話したいですか？）"), title,
			h("label", { for: "topic-body" }, "内容"), text,
			status, submit));
}

// ---------- One topic ----------
export function communityTopicPage(id) {
	const status = statusBanner();
	const body = h("div", {});
	const page = h("div", { class: "section", style: "max-width:900px", "data-title": "コミュニティ" }, status, body);
	let busy = false;

	async function load() {
		try {
			const data = await forum.get(id);
			if (data.question.board !== BOARD) { location.replace(`#/trouble/q/${id}`); return; } // a 困っている question
			status.show(null);
			draw(data);
		} catch (e) { status.show(errMsg(e)); }
	}
	async function act(fn) {
		if (busy) return false;
		busy = true;
		try { await fn(); await load(); return true; } catch (e) { status.show(errMsg(e)); return false; } finally { busy = false; }
	}
	const actions = (type, post, extra = []) => h("div", { class: "post-actions" },
		h("button", { class: "chip", type: "button", "aria-pressed": String(post.votedByMe), onclick: () => act(() => forum.vote(type, post.id)) },
			`${post.votedByMe ? "✓ " : ""}いいね ${post.helpfulCount}`),
		...extra,
		h("button", { class: "chip", type: "button", onclick: () => report(type, post.id) }, "通報"));

	function draw({ question: t, answers: comments }) {
		document.title = `${t.title} | マノリンク`;
		markSeen("community", t.id, comments.length);
		const nick = h("input", { value: savedNickname.get(), maxlength: 30, placeholder: "ニックネーム", "aria-label": "ニックネーム" });
		const asStaff = staffChoice();
		const text = h("textarea", { maxlength: 5000, placeholder: "あなたの考えを書く", "aria-label": "コメント" });
		const formStatus = statusBanner();
		const submit = h("button", { class: "btn primary", type: "submit" }, "コメントする");
		mount(body,
			h("a", { class: "small", href: "#/community" }, "← コミュニティ"),
			h("div", { style: "margin-top:6px" }, h("span", { class: "accent small" }, catLabel(t.category))),
			h("h2", { style: "margin:4px 0;font-size:var(--fs-large)" }, t.title),
			h("div", { class: "muted small" }, meta(t)),
			saveButton({ kind: "community", id: t.id, title: t.title, href: `#/community/t/${t.id}`, sub: catLabel(t.category), seen: comments.length }),
			h("p", { class: "prewrap" }, t.body),
			actions("question", t, t.mine ? [h("button", {
				class: "chip", type: "button",
				onclick: async () => { if (confirm("この話題と、ついたコメントが見えなくなります。削除しますか？")) { try { await forum.deleteQuestion(t.id); location.hash = "#/community"; } catch (e) { status.show(errMsg(e)); } } },
			}, "この話題を削除")] : []),
			h("hr", { style: "border:0;border-top:1px solid var(--divider);margin:16px 0" }),
			h("h3", {}, comments.length ? `コメント ${comments.length}件` : "まだコメントはありません"),
			comments.map((c) => h("article", { class: "card", style: "margin:10px 0" },
				h("p", { class: "prewrap", style: "margin:4px 0" }, c.body),
				h("div", { class: "muted small" }, meta(c)),
				actions("answer", c, c.mine ? [h("button", { class: "chip", type: "button", onclick: () => confirm("このコメントを削除しますか？") && act(() => forum.deleteAnswer(c.id)) }, "削除")] : []))),
			h("form", {
				class: "form", style: "margin-top:20px",
				onsubmit: async (e) => {
					e.preventDefault();
					const n = nick.value.trim(), b = text.value.trim();
					if (!n || !b) { formStatus.show(!n ? "ニックネームを入力してください。" : "コメントを入力してください。"); return; }
					submit.disabled = true;
					try { await forum.answer(t.id, n, b, asStaff.on()); savedNickname.set(n); await load(); }
					catch (err) { formStatus.show(errMsg(err)); }
					finally { submit.disabled = false; }
				},
			},
				h("h3", {}, "コメントする"),
				h("p", { class: "notice-text small" }, "ちがう意見も大切に。個人がわかる情報は書かないでください。"),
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
