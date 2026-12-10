// Ratings shared with the app through the same server: loading everyone's, and tapping your own stars.
// Used by the 地図 page (医療, 学校, イベント, 仕事 cards).

import { ratings } from "../api.js";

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
