// 保存したもの: places (医療・学校・イベント・仕事) and 困っている / コミュニティ threads the user saved with ☆.
// Kept in this browser (localStorage), like the other settings. For each, how many reviews or comments it had
// when the user last looked, so the header can say what is new ("お知らせ").
//
// Item: { kind: "place" | "trouble" | "community", id, title, href, sub, startsAt?, savedAt, seen }
//   seen = reviews (places) or comments (threads) when last looked at.

import { reviews, forum } from "./api.js";

const KEY = "saved-items";
const UPDATES_KEY = "saved-updates";
const SOON_DAYS = 7; // a saved event counts as news this many days before it starts

export function savedItems() {
	try {
		const list = JSON.parse(localStorage.getItem(KEY));
		return Array.isArray(list) ? list : [];
	} catch {
		return [];
	}
}

function store(list) {
	localStorage.setItem(KEY, JSON.stringify(list));
	window.dispatchEvent(new Event("saved-changed"));
}

export const isSaved = (kind, id) => savedItems().some((x) => x.kind === kind && x.id === String(id));

/** Saves or un-saves; returns true when now saved. item: { kind, id, title, href, sub, startsAt, seen } */
export function toggleSaved(item) {
	const list = savedItems();
	const i = list.findIndex((x) => x.kind === item.kind && x.id === String(item.id));
	if (i >= 0) {
		list.splice(i, 1);
		store(list);
		return false;
	}
	list.unshift({ ...item, id: String(item.id), savedAt: Date.now(), seen: item.seen ?? 0 });
	store(list);
	return true;
}

export function removeSaved(kind, id) {
	store(savedItems().filter((x) => !(x.kind === kind && x.id === String(id))));
}

/** The user has looked at it now: what it has (reviews or comments) is no longer new. */
export function markSeen(kind, id, count) {
	const list = savedItems();
	const item = list.find((x) => x.kind === kind && x.id === String(id));
	if (!item || item.seen === count) return;
	item.seen = count;
	const updates = lastUpdates();
	if (updates) { updates.counts[`${kind}:${id}`] = count; localStorage.setItem(UPDATES_KEY, JSON.stringify(updates)); }
	store(list);
}

/** Days until a saved event starts, if it starts within SOON_DAYS (0 = today); else null. */
export function soonDays(item) {
	if (!item.startsAt) return null;
	const ms = new Date(item.startsAt) - Date.now();
	if (ms < -3 * 3600e3 || ms > SOON_DAYS * 86400e3) return null;
	return Math.max(0, Math.floor(ms / 86400e3));
}

function lastUpdates() {
	try { return JSON.parse(localStorage.getItem(UPDATES_KEY)); } catch { return null; }
}

/**
 * Current counts from the server: { "place:<id>": reviews, "trouble:<id>": comments, ... }.
 * Asked at most every 2 minutes (unless force); the last answer is kept in this browser.
 */
export async function refreshCounts(force = false) {
	const last = lastUpdates();
	if (!force && last && Date.now() - last.at < 120e3) return last.counts;
	const list = savedItems();
	const counts = { ...(last?.counts ?? {}) };
	const placeIds = list.filter((x) => x.kind === "place").map((x) => x.id);
	const jobs = [];
	if (placeIds.length) {
		jobs.push(reviews.counts(placeIds).then((c) => { for (const [id, n] of Object.entries(c)) counts[`place:${id}`] = n; }));
	}
	for (const t of list.filter((x) => x.kind !== "place").slice(0, 30)) {
		jobs.push(forum.get(t.id).then(({ answers }) => { counts[`${t.kind}:${t.id}`] = answers.length; }, (e) => {
			if (/削除|非表示/.test(e.message)) counts[`${t.kind}:${t.id}`] = -1; // removed
		}));
	}
	await Promise.allSettled(jobs);
	localStorage.setItem(UPDATES_KEY, JSON.stringify({ at: Date.now(), counts }));
	return counts;
}

/** What is new for one saved item: { added (new reviews/comments), soon (days to start, or null), removed }. */
export function newsFor(item, counts) {
	const now = counts?.[`${item.kind}:${item.id}`];
	return {
		added: typeof now === "number" && now > item.seen ? now - item.seen : 0,
		removed: now === -1,
		soon: soonDays(item),
	};
}

/** How many saved items have something new (for the badge in the header). */
export function newsCount(counts) {
	return savedItems().filter((x) => { const n = newsFor(x, counts); return n.added || n.soon !== null; }).length;
}
