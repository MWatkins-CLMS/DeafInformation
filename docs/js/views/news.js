// ニュース: official announcements from the site admin (posted with `npm run news` in ratings-api/).

import { h, mount, statusBanner, jpDate } from "../ui.js";
import { news } from "../api.js";
import { listFilter } from "./filters.js";

const CATEGORY = {
	important: ["重要", "#C62828"],
	update: ["アプリ更新", "#2E7D32"],
	event: ["イベント", "#6A1B9A"],
	notice: ["お知らせ", "#1776CF"],
};

export function newsPage() {
	const status = statusBanner();
	const list = h("div", { "aria-live": "polite" });
	let posts = null; // null until loaded

	const filter = listFilter({
		name: "お知らせ", placeholder: "お知らせをキーワードで探す",
		groups: [
			{ key: "cat", title: "種類", multi: true, options: Object.entries(CATEGORY).map(([key, [label]]) => ({ key, label })) },
			{ key: "when", title: "期間", options: [{ key: 0, label: "すべて" }, { key: 7, label: "1週間以内" }, { key: 30, label: "1か月以内" }, { key: 365, label: "1年以内" }] },
		],
		onChange: draw,
	});

	function draw() {
		if (!posts) return;
		const st = filter.state;
		const since = st.when ? Date.now() / 1000 - st.when * 86400 : 0;
		const shown = posts.filter((p) => filter.keywordMatches(p.title, p.body) &&
			(st.cat.size === 0 || st.cat.has(CATEGORY[p.category] ? p.category : "notice")) && p.publishedAt >= since);
		filter.report(posts.length, shown.length);
		mount(list, shown.length ? shown.map(card)
			: h("div", { class: "card empty" }, posts.length ? "条件に合うお知らせはありません。" : "現在、お知らせはありません。"));
	}

	news.list().then((p) => {
		status.show(null);
		posts = p;
		draw();
	}).catch(() => status.show("お知らせを読み込めませんでした。インターネット接続を確認してください。"));

	return h("div", { class: "news" },
		h("div", { class: "official-header" },
			h("img", { src: "img/logo.png", alt: "" }),
			h("div", {}, h("h2", {}, "マノリンク 公式お知らせ"), h("div", { class: "small" }, "運営事務局からの公式情報")),
			h("span", { class: "badge-official", "aria-label": "公式アカウント" }, "✓ 公式")),
		h("p", { class: "small", style: "margin:10px 18px;color:var(--text-2)" }, "このページの情報は、マノリンク運営事務局が発信している公式のお知らせです。"),
		filter.el,
		h("div", { style: "padding:0 18px" }, status),
		list,
		h("p", { class: "center muted", style: "font-size:14px;margin:16px" }, "© マノリンク運営事務局"));
}

function card(p) {
	const [label, color] = CATEGORY[p.category] ?? CATEGORY.notice;
	const long = p.body.length > 120 || (p.body.match(/\n/g) ?? []).length >= 3;
	const body = h("div", { class: `body${long ? " clamp" : ""}` }, p.body);
	const toggle = long ? h("button", {
		class: "link-button", type: "button", "aria-expanded": "false",
		onclick: () => {
			const open = body.classList.toggle("clamp") === false;
			toggle.textContent = open ? "閉じる ▲" : "続きを読む ▼";
			toggle.setAttribute("aria-expanded", String(open));
		},
	}, "続きを読む ▼") : null;

	return h("article", { class: `news-card${p.category === "important" ? " important" : ""}` },
		h("div", { class: "bar", style: `background:${color}` }),
		h("div", { class: "content" },
			h("div", { class: "top" },
				h("span", { class: "badge", style: `background:${color}` }, label),
				p.pinned ? h("span", {}, "📌 固定") : null,
				h("span", { class: "date" }, jpDate(p.publishedAt))),
			h("h3", {}, p.title),
			body, toggle,
			h("div", { class: "from" }, "発信：マノリンク運営事務局")));
}
