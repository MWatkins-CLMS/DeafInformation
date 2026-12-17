// #/staff/reports — for ManoLink staff: reported posts, reviews and replies. A report never hides anything by itself;
// staff decide here (the server, ratings-api/src/reports.ts, checks that they are staff and may decide).
// #/staff/members — for the admin, one step above staff: who is staff. #/staff/members/<username> — removing someone,
// with everything they posted, because the ✓ スタッフ mark stays on it.

import { h, mount, statusBanner, pageHeader, timeAgo, jpDate, staffMark } from "../ui.js";
import { auth, reports, staff, currentUser } from "../api.js";
import { findPlace, placeHref } from "./place.js";

const TYPES = { question: "質問・話題", answer: "回答・コメント", review: "口コミ", reply: "口コミへの返信", event: "イベント" };
const postHref = (p) => (p.placeId ? placeHref(p.placeId) : p.board === "community" ? `#/community/t/${p.thread}` : `#/trouble/q/${p.thread}`);

/** Links between the staff pages, with how much is waiting. */
export function staffNav(current) {
	const me = currentUser();
	const todo = me?.todo ?? { reports: 0, claims: 0 };
	return h("div", { class: "chip-links" }, [["#/staff/reports", `通報（${todo.reports}件）`], ["#/staff", `公式プロフィール（${todo.claims}件）`], ...(me?.admin ? [["#/staff/members", "スタッフの管理"]] : [])]
		.map(([href, label]) => h("a", { class: "chip-link", href, "aria-current": href === current ? "page" : null }, label)));
}

/** For staff, on a form that posts: whether to carry the ✓ スタッフ mark. Nothing for everyone else. */
export function staffChoice() {
	if (!currentUser()?.staff) return { el: null, on: () => undefined };
	const box = h("input", { type: "checkbox", checked: true });
	return {
		on: () => box.checked,
		el: h("div", { class: "staff-choice" }, h("label", { class: "check" }, box, " 「✓ スタッフ」の印をつけて投稿する"),
			h("div", { class: "small muted" }, "個人として書くときは、外してください。「スタッフ」「公式」など、運営者に聞こえるニックネームには、いつも印がつきます。")),
	};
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
			h("div", {}, h("span", { class: "kind-tag" }, TYPES[p.type]), " ", h("a", { href: postHref(p) }, p.title ?? place?.name ?? "場所のページ")),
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

const ROLE = { admin: "管理者", staff: "スタッフ", user: "以前のスタッフ" };

/** #/staff/members — the admin adds staff, and opens the form to remove them. */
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
				h("div", { "data-no-furigana": "" }, h("strong", {}, p.nickname), `（${p.username}）　`, h("span", { class: "kind-tag" }, ROLE[p.role]),
					p.removedAt ? h("span", { class: "small muted" }, `　${jpDate(p.removedAt)}に外しました`) : null),
				p.role === "admin" ? null : h("a", { class: "chip", href: `#/staff/members/${p.username}` }, p.role === "staff" ? "スタッフから外す…" : "投稿の履歴"))));
		} catch (e) { mount(listEl); status.show(e.message); }
	}

	async function addStaff(username) {
		if (!confirm(`「${username}」をスタッフにしますか？\n通報と公式プロフィールを、決められるようになります。`)) return;
		add.disabled = true;
		done.textContent = "";
		try {
			const p = await staff.set(username, true);
			status.show(null);
			done.textContent = `✓ 「${p.nickname}」さんをスタッフにしました。`;
			name.value = "";
			await load();
		} catch (e) { status.show(e.message); } finally { add.disabled = false; }
	}

	const page = (...content) => h("div", {}, pageHeader("スタッフの管理", "マノリンクの管理者用"), h("div", { class: "section claim-page" }, content));
	if (!me?.admin) return page(h("p", { class: "empty" }, "このページは、マノリンクの管理者専用です。"));
	load();
	return page(staffNav("#/staff/members"),
		h("p", { class: "small" }, "スタッフは、通報された投稿と、公式プロフィールの申し込みを決められます。スタッフを増やしたり外したりできるのは、管理者だけです。"),
		h("form", { class: "form card", onsubmit: (e) => { e.preventDefault(); if (name.value.trim()) addStaff(name.value.trim()); } },
			h("label", { for: "staff-name" }, "スタッフにする人のユーザー名（ニックネームではありません）"), name,
			h("div", { class: "actions" }, add)),
		status, done, listEl);
}

/** #/staff/members/<username> — removing someone from the staff, with everything they posted so the admin can hide posts. */
export function staffPersonPage(username) {
	const status = statusBanner();
	const body = h("div", {}, h("p", { class: "muted" }, "読み込んでいます…"));
	const page = h("div", {}, pageHeader("スタッフを外す・投稿の履歴", "マノリンクの管理者用"),
		h("div", { class: "section claim-page" }, h("a", { class: "small", href: "#/staff/members" }, "← スタッフの管理"), status, body));
	if (!currentUser()?.admin) {
		mount(body, h("p", { class: "empty" }, "このページは、マノリンクの管理者専用です。"));
		return page;
	}
	let onlyMarked = false;

	/** Runs a change with the button off, then loads everything again. */
	const act = (label, cls, ask, job) => {
		const b = h("button", { class: cls, type: "button", onclick: async () => {
			if (!confirm(ask)) return;
			b.disabled = true;
			try { await job(); status.show(null); await load(); }
			catch (e) { status.show(e.message); status.scrollIntoView({ block: "center" }); b.disabled = false; }
		} }, label);
		return b;
	};

	async function load() {
		try { await draw(await staff.posts(username)); } catch (e) { mount(body); status.show(e.message); }
	}

	async function draw(p) {
		const places = new Map(await Promise.all([...new Set(p.posts.map((x) => x.placeId).filter(Boolean))].map(async (id) => [id, (await findPlace(id))?.name])));
		const marked = p.posts.filter((x) => x.staff);
		const shown = onlyMarked ? marked : p.posts;
		const filter = h("input", { type: "checkbox", checked: onlyMarked, onchange: () => { onlyMarked = filter.checked; draw(p); } });
		mount(body,
			h("section", { class: "card" },
				h("h2", { style: "margin-top:0" }, h("span", { "data-no-furigana": "" }, `${p.nickname}（${p.username}）`), " ", h("span", { class: "kind-tag" }, ROLE[p.role])),
				p.role === "staff"
					? [h("p", {}, "スタッフから外すと、すぐに、通報や公式プロフィールを決められなくなり、「✓ スタッフ」の印もつけられなくなります。"),
						act("スタッフから外す", "btn danger", `「${p.nickname}」さんをスタッフから外しますか？\nこれまでの投稿は、印がついたまま残ります。`, () => staff.set(p.username, false))]
					: h("p", { role: "status" }, `✓ ${jpDate(p.removedAt)}に、スタッフから外しました。`),
				h("p", { class: "small muted" }, "これまでの投稿の「✓ スタッフ」の印は、外したあとも残ります。問題のある投稿は、下の一覧から非表示にしてください。")),
			h("h2", {}, `投稿の履歴（${p.posts.length}件、そのうち「✓ スタッフ」の印つき ${marked.length}件）`),
			h("p", { class: "small" }, "印のない投稿は、個人として書いたものです。問題があるときのほかは、ほかの人に話さないでください。本人が削除した投稿は、表示されません。"),
			p.posts.length ? h("label", { class: "check" }, filter, " 「✓ スタッフ」の印がある投稿だけを表示する") : null,
			...(shown.length ? shown.map((x) => h("article", { class: `card${x.hidden ? " post-hidden" : ""}` },
				h("div", {}, h("span", { class: "kind-tag" }, TYPES[x.type]), " ",
					x.hidden ? h("strong", {}, x.title ?? places.get(x.placeId) ?? "") : h("a", { href: postHref(x) }, x.title ?? places.get(x.placeId) ?? "場所のページ")),
				h("p", { class: "prewrap reported-text" }, x.body),
				h("div", { class: "small muted" }, h("span", { "data-no-furigana": "" }, x.nickname), " ", staffMark(x), `　${jpDate(x.version)}`),
				h("div", { class: "actions" }, x.hidden
					? [h("strong", {}, "非表示です"), act("もう一度表示する", "btn outline", "この投稿を、もう一度表示しますか？", () => staff.setHidden(p.username, x, false))]
					: act("非表示にする", "btn outline", "この投稿を非表示にしますか？（あとで戻せます）", () => staff.setHidden(p.username, x, true)))))
				: [h("p", { class: "empty" }, "投稿はありません。")]));
	}

	load();
	return page;
}
