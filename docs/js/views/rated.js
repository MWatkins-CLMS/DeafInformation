// 医療 (clinics) and 学校 (schools): entries with everyone's average rating and your own stars.
// Ratings are shared with the app through the same server.

import { h, mount, pageHeader, statusBanner, starButtons, averageText } from "../ui.js";
import { ratings } from "../api.js";
import { DATA } from "../data.js";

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

function ratedList({ heading, items, label, lines }) {
	const status = statusBanner();
	const list = h("div", {});
	let summaries = {};

	function redraw() {
		mount(list, items.map((item) => {
			const s = summaries[item.id];
			return h("article", { class: "card" },
				lines(item),
				h("div", { class: "rating-line" }, label, "　", averageText(s?.average ?? 0, s?.count ?? 0)),
				h("div", { class: "small" }, "あなたの評価"),
				starButtons(s?.myRating ?? 0, (star) => tapStar(item, star, summaries, status, redraw)));
		}));
	}

	const page = h("div", {}, pageHeader(heading), h("div", { class: "section", style: "padding-bottom:0" }, status), list);
	redraw();
	loadRatings(status).then((s) => { summaries = s; redraw(); });
	return page;
}

export function clinicsPage() {
	return ratedList({
		heading: "Doctors",
		label: "",
		items: DATA.clinics,
		lines: (c) => [h("h3", {}, c.name), h("div", { style: "font-style:italic" }, c.doctor), h("div", {}, c.location)],
	});
}

export function schoolsPage() {
	return ratedList({
		heading: "Schools",
		label: "生徒の評価",
		items: DATA.schools,
		lines: (s) => [h("h3", {}, s.name), h("div", { style: "font-style:italic" }, s.teachers), h("div", {}, s.prefecture + (s.address || ""))],
	});
}
