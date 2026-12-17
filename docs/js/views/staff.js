// #/staff/reports — for ManoLink staff: reported posts, reviews and replies. A report never hides anything by itself;
// staff decide here (the server, ratings-api/src/reports.ts, checks that they are staff and may decide).
// #/staff/members — for the admin, one step above staff: who is staff.

import { h, mount, statusBanner, pageHeader, timeAgo } from "../ui.js";
import { auth, reports, staff, currentUser } from "../api.js";
import { findPlace, placeHref } from "./place.js";

const TYPES = { question: "質問・話題", answer: "回答・コメント", review: "口コミ", reply: "口コミへの返信" };

/** Links between the staff pages, with how much is waiting. */
export function staffNav(current) {
	const me = currentUser();
	const todo = me?.todo ?? { reports: 0, claims: 0 };
	return h("div", { class: "chip-links" }, [["#/staff/reports", `通報（${todo.reports}件）`], ["#/staff", `公式プロフィール（${todo.claims}件）`], ...(me?.admin ? [["#/staff/members", "スタッフの管理"]] : [])]
		.map(([href, label]) => h("a", { class: "chip-link", href, "aria-current": href === current ? "page" : null }, label)));
}

export function staffReportsPage() {
	const status = statusBanner();
	const nav = h("div", {}, staffNav("#/staff/reports"));
	const body = h("div", {}, h("p", { class: "muted" }, "読み込んでいます…"));

	async function load() {
		try {
			const { waiting, hidden } = await reports.list();
			const part = async (title, posts, empty) => [h("h2", {}, `${title}（${posts.length}件）`),
				...(posts.length ? await Promise.all(posts.map((p) => card({ ...p, isHidden: posts === hidden }))) : [h("p", { class: "empty" }, empty)])];
			mount(body, await part("確認待ち", waiting, "確認待ちの通報はありません。"), await part("スタッフが非表示にしたもの", hidden, "ありません。"));
		} catch (e) { mount(body); status.show(e.message); }
	}

	async function card(p) {
		const place = p.placeId ? await findPlace(p.placeId) : null;
		const href = p.placeId ? placeHref(p.placeId) : p.board === "community" ? `#/community/t/${p.thread}` : `#/trouble/q/${p.thread}`;
		const act = (label, decision, cls, ask) => {
			const b = h("button", { class: cls, type: "button", onclick: async () => {
				if (!confirm(ask)) return;
				b.disabled = true;
				try { await reports.decide(p, decision); status.show(null); await load(); await auth.check(); }
				catch (e) { status.show(e.message); status.scrollIntoView({ block: "center" }); b.disabled = false; }
			} }, label);
			return b;
		};
		return h("article", { class: "card" },
			h("div", {}, h("span", { class: "kind-tag" }, TYPES[p.type]), " ", h("a", { href }, p.title ?? place?.name ?? "場所のページ")),
			h("p", { class: "prewrap reported-text" }, p.body),
			h("div", { class: "small muted" }, h("span", { "data-no-furigana": "" }, p.nickname), "　", timeAgo(p.version)),
			h("h3", {}, `通報（${p.reports.length}件）`),
			h("ul", { class: "small" }, p.reports.map((r) => h("li", {}, r.reason || "（理由なし）", "　", timeAgo(r.at)))),
			p.own ? h("p", { class: "muted" }, "自分の投稿についての通報は、自分では決められません。")
				: h("div", { class: "actions" }, p.isHidden
					? act("もう一度表示する", "restore", "btn outline", "この投稿を、もう一度表示しますか？")
					: [act("非表示にする", "hide", "btn primary", "この投稿を非表示にしますか？（あとで戻せます）"), act("問題なし（そのまま表示）", "keep", "btn outline", "問題なしとして、この投稿の通報を終わりにしますか？")]));
	}

	if (currentUser()?.staff) load();
	else mount(body, h("p", { class: "empty" }, "このページは、マノリンクのスタッフ専用です。"));
	return h("div", {}, pageHeader("通報の確認", "マノリンクのスタッフ用"),
		h("div", { class: "section claim-page" }, currentUser()?.staff ? nav : null,
			h("p", { class: "small" }, "通報の数だけでは決めず、内容を読んで判断してください。1人が何度も通報している場合があります。悪い評価というだけでは、非表示にする理由になりません。"), status, body));
}

/** #/staff/members — the admin adds and removes staff. */
export function staffMembersPage() {
	const me = currentUser();
	const status = statusBanner();
	const listEl = h("div", {}, h("p", { class: "muted" }, "読み込んでいます…"));
	const name = h("input", { id: "staff-name", maxlength: 20, required: true, autocapitalize: "none", spellcheck: "false", autocomplete: "off" });
	const add = h("button", { class: "btn primary", type: "submit" }, "スタッフにする");
	const done = h("p", { class: "small", role: "status" });

	async function load() {
		try {
			const people = await staff.list();
			mount(listEl, people.map((p) => h("article", { class: "card saved-item" },
				h("div", { "data-no-furigana": "" }, h("strong", {}, p.nickname), `（${p.username}）　`, h("span", { class: "kind-tag" }, p.role === "admin" ? "管理者" : "スタッフ")),
				p.role === "staff" ? h("button", { class: "chip", type: "button", onclick: () => change(p.username, false) }, "スタッフから外す") : null)));
		} catch (e) { mount(listEl); status.show(e.message); }
	}

	async function change(username, on) {
		if (!confirm(on ? `「${username}」をスタッフにしますか？\n通報と公式プロフィールを、決められるようになります。` : `「${username}」をスタッフから外しますか？`)) return;
		add.disabled = true;
		done.textContent = "";
		try {
			const p = await staff.set(username, on);
			status.show(null);
			done.textContent = on ? `✓ 「${p.nickname}」さんをスタッフにしました。` : `✓ 「${p.nickname}」さんをスタッフから外しました。`;
			if (on) name.value = "";
			await load();
		} catch (e) { status.show(e.message); } finally { add.disabled = false; }
	}

	const page = (...content) => h("div", {}, pageHeader("スタッフの管理", "マノリンクの管理者用"), h("div", { class: "section claim-page" }, content));
	if (!me?.admin) return page(h("p", { class: "empty" }, "このページは、マノリンクの管理者専用です。"));
	load();
	return page(staffNav("#/staff/members"),
		h("p", { class: "small" }, "スタッフは、通報された投稿と、公式プロフィールの申し込みを決められます。スタッフを増やしたり外したりできるのは、管理者だけです。"),
		h("form", { class: "form card", onsubmit: (e) => { e.preventDefault(); if (name.value.trim()) change(name.value.trim(), true); } },
			h("label", { for: "staff-name" }, "スタッフにする人のユーザー名（ニックネームではありません）"), name,
			h("div", { class: "actions" }, add)),
		status, done, listEl);
}
