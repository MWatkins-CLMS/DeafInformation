// 医療 (clinics) and 学校 (schools): entries with everyone's average rating and your own stars.
// Ratings are shared with the app through the same server.

import { h, mount, pageHeader, statusBanner, starButtons, averageText } from "../ui.js";
import { ratings } from "../api.js";
import { DATA } from "../data.js";
import { listFilter, optionsFrom, prefectureOf, passesRating, RATING_OPTIONS } from "./filters.js";

/** Applies a tap on star n: same star again clears your rating (as in the app). */
export async function tapStar(item, star, summaries, status, redraw) {
	const clearing = (summaries[item.id]?.myRating ?? 0) === star;
	const previous = summaries[item.id];
	summaries[item.id] = { ...(previous ?? { average: 0, count: 0 }), myRating: clearing ? 0 : star }; // show it straight away
	redraw();
	try {
		summaries[item.id] = clearing ? await ratings.clear(item.id) : await ratings.set(item.id, star);
		status.show(null);
	} catch (e) {
		summaries[item.id] = previous; // undo
		status.show("評価を送信できませんでした。もう一度お試しください。");
	}
	redraw();
}

/** Loads everyone's ratings; returns {} and shows the banner if the server can't be reached. */
export async function loadRatings(status) {
	try {
		const s = await ratings.all();
		status.show(null);
		return s;
	} catch {
		status.show("評価を読み込めませんでした。インターネット接続を確認してください。");
		return {};
	}
}

const SORT_OPTIONS = [{ key: "default", label: "標準" }, { key: "average", label: "評価が高い順" }, { key: "count", label: "評価の多い順" }];
const MINE_OPTIONS = [{ key: "all", label: "すべて" }, { key: "rated", label: "評価したもの" }, { key: "unrated", label: "まだ評価していないもの" }];

/** A rated list with filters: keyword, prefecture, rating, your own rating, and the order. */
function ratedList({ heading, name, placeholder, items, label, lines, text, prefecture, mapType }) {
	const status = statusBanner();
	const list = h("div", {});
	let summaries = {};

	const filter = listFilter({
		name, placeholder,
		groups: [
			{ key: "pref", title: "都道府県", multi: true, options: optionsFrom(items, prefecture) },
			{ key: "stars", title: label || "評価", options: RATING_OPTIONS },
			{ key: "mine", title: "あなたの評価", options: MINE_OPTIONS },
			{ key: "sort", title: "並び順", options: SORT_OPTIONS },
		],
		onChange: redraw,
	});

	function redraw() {
		const st = filter.state;
		const shown = items.filter((item) => {
			const s = summaries[item.id];
			return filter.keywordMatches(text(item)) &&
				(st.pref.size === 0 || st.pref.has(prefecture(item))) &&
				passesRating(s, st.stars) &&
				(st.mine === "all" || (st.mine === "rated") === !!s?.myRating);
		});
		const avg = (i) => summaries[i.id]?.count ? summaries[i.id].average : -1;
		const cnt = (i) => summaries[i.id]?.count ?? 0;
		if (st.sort === "average") shown.sort((a, b) => avg(b) - avg(a) || cnt(b) - cnt(a));
		if (st.sort === "count") shown.sort((a, b) => cnt(b) - cnt(a) || avg(b) - avg(a));
		filter.report(items.length, shown.length);
		mount(list, shown.length ? shown.map((item) => {
			const s = summaries[item.id];
			return h("article", { class: "card" },
				lines(item),
				h("div", { class: "rating-line" }, label, label ? "　" : "", averageText(s?.average ?? 0, s?.count ?? 0)),
				h("div", { class: "small" }, "あなたの評価"),
				starButtons(s?.myRating ?? 0, (star) => tapStar(item, star, summaries, status, redraw)));
		}) : h("p", { class: "empty" }, "条件に合うものはありません"));
	}

	const mapLink = h("div", { class: "section", style: "padding-bottom:0;text-align:right" },
		h("a", { class: "btn outline", href: `#/map?type=${mapType}` }, "地図で見る"));
	const page = h("div", {}, pageHeader(heading), mapLink, filter.el, h("div", { class: "section", style: "padding-bottom:0" }, status), list);
	loadRatings(status).then((s) => { summaries = s; redraw(); });
	return page;
}

export function clinicsPage() {
	return ratedList({
		heading: "Doctors",
		mapType: "clinic",
		name: "医療機関",
		placeholder: "病院名・先生・地域で探す（例：歯科、大阪）",
		label: "",
		items: DATA.clinics,
		text: (c) => [c.name, c.doctor, c.location].join(" "),
		prefecture: (c) => prefectureOf(c.location),
		lines: (c) => [h("h3", {}, c.name), h("div", { style: "font-style:italic" }, c.doctor), h("div", {}, c.location)],
	});
}

export function schoolsPage() {
	return ratedList({
		heading: "Schools",
		mapType: "school",
		name: "学校",
		placeholder: "学校名・先生・地域で探す（例：聴覚支援、兵庫）",
		label: "生徒の評価",
		items: DATA.schools,
		text: (s) => [s.name, s.teachers, s.prefecture, s.address].join(" "),
		prefecture: (s) => s.prefecture || prefectureOf(s.address),
		lines: (s) => [h("h3", {}, s.name), h("div", { style: "font-style:italic" }, s.teachers), h("div", {}, s.prefecture + (s.address || ""))],
	});
}
