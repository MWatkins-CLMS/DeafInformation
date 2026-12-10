// イベント / 仕事 / 地図で探す: 国土地理院 map + filters (deaf-friendliness, category, 手話通訳, map area) + rated list.
// Same behaviour as the app's EventListView: moving the map filters the list, pins follow the other filters,
// tapping a pin selects the event, tapping an event moves the map to it.

import { h, mount, pageHeader, statusBanner, starButtons, averageText, jpDateTime, chipRow } from "../ui.js";
import { DATA } from "../data.js";
import { tapStar, loadRatings } from "./rated.js";
import { userEvents } from "../api.js";
import { fold } from "./search.js";
import { loadLeaflet } from "../leaflet.js";

const KINDS = {
	events: { header: "Events", events: () => DATA.events, categories: () => DATA.eventCategories },
	career: { header: "Career Events", events: () => DATA.careerEvents, categories: () => DATA.careerCategories },
	all: { header: "Events & Career", events: () => [...DATA.events, ...DATA.careerEvents], categories: () => [...DATA.eventCategories, ...DATA.careerCategories] },
};

const RATING_OPTIONS = [{ key: 0, label: "すべて" }, { key: 1, label: "★1以上" }, { key: 2, label: "★2以上" }, { key: 3, label: "★3以上" }, { key: 4, label: "★4以上" }, { key: 5, label: "★5" }];

/** selectId (optional): an event to open straight away, e.g. from the search results. */
export async function eventPage(kind, startCategory, selectId) {
	const k = KINDS[kind];
	let allEvents = k.events();
	// Events posted by users (イベントを作る) join the sample events on the イベント page and the map.
	let userLoadFailed = false;
	if (kind !== "career") {
		try {
			allEvents = [...allEvents, ...(await userEvents.list())].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
		} catch { userLoadFailed = true; }
	}
	const categories = k.categories();
	const catLabel = Object.fromEntries(categories.map((c) => [c.key, c.label]));

	// ---- filter state ----
	let minStars = 0;
	const selected = new Set(startCategory && catLabel[startCategory] ? [startCategory] : []);
	let interpreterOnly = false;
	let words = []; // keyword, folded and split
	let bounds = null; // visible map area (L.LatLngBounds) or null
	let summaries = {};
	let selectedId = null;

	const passesRating = (e) => {
		if (!minStars) return true;
		const s = summaries[e.id];
		return s?.count > 0 && Math.round(s.average * 10) / 10 >= minStars;
	};
	const passesKeyword = (e) => {
		if (!words.length) return true;
		const hay = fold([e.title, e.organizer, e.venue, e.prefecture, e.address, e.description, ...e.categories.map((c) => catLabel[c])].join(" "));
		return words.every((w) => hay.includes(w));
	};
	const passesNonMap = (e) => passesRating(e) && passesKeyword(e) && (!interpreterOnly || e.hasInterpreter) &&
		(selected.size === 0 || e.categories.some((c) => selected.has(c)));
	const hasLoc = (e) => e.lat !== null && e.lon !== null;

	// ---- page pieces ----
	const status = statusBanner();
	const mapEl = h("div", { class: "map", role: "application", "aria-label": "イベントの地図。地図を動かすと、表示範囲のイベントだけが下の一覧に表示されます。" });
	const summaryEl = h("span", { class: "summary" });
	const toggle = h("button", { class: "chip", type: "button", "aria-expanded": "false", onclick: () => setPanel(panel.hidden) }, "開く ▼");
	const ratingChips = chipRow(RATING_OPTIONS, (key) => key === minStars, (key) => { minStars = key; ratingChips.refresh(); apply(); }, "ろう者にやさしい度");
	const catChips = chipRow(categories, (key) => selected.has(key), (key) => { selected.has(key) ? selected.delete(key) : selected.add(key); apply(); }, "イベントの種類");
	const interpChips = chipRow([{ key: false, label: "指定なし" }, { key: true, label: "手話通訳ありのみ" }], (key) => key === interpreterOnly,
		(key) => { interpreterOnly = key; interpChips.refresh(); apply(); }, "手話通訳");
	const panel = h("div", { class: "filter-panel", hidden: true },
		h("h4", {}, "ろう者にやさしい度"), ratingChips.el,
		h("h4", {}, "イベントの種類（複数選択できます）"), catChips.el,
		h("h4", {}, "手話通訳"), interpChips.el);
	const keyword = h("input", {
		class: "search", type: "search", placeholder: "イベント名・主催者・場所で探す（例：手話カフェ、大阪）", "aria-label": "イベントをキーワードで絞り込む", autocomplete: "off",
		oninput: () => { words = fold(keyword.value).split(/\s+/).filter(Boolean); apply(); },
	});
	const countEl = h("div", { class: "result-count", "aria-live": "polite" });
	const list = h("div", {});

	function setPanel(open) {
		panel.hidden = !open;
		toggle.textContent = open ? "閉じる ▲" : "開く ▼";
		toggle.setAttribute("aria-expanded", String(open));
	}

	function apply() {
		const matches = allEvents.filter((e) => passesNonMap(e) && (!bounds || !hasLoc(e) || bounds.contains([e.lat, e.lon])));
		mount(list, matches.length ? matches.map(card) : h("p", { class: "empty" }, "条件に合うイベントはありません"));
		countEl.textContent = `${allEvents.length}件中 ${matches.length}件を表示` + (bounds ? "（地図の表示範囲内。オンラインなど場所のないイベントは常に表示）" : "");
		const parts = [];
		if (keyword.value.trim()) parts.push(`「${keyword.value.trim()}」`);
		if (minStars) parts.push(minStars === 5 ? "★5" : `★${minStars}以上`);
		for (const c of categories) if (selected.has(c.key)) parts.push(c.label);
		if (interpreterOnly) parts.push("手話通訳あり");
		summaryEl.textContent = parts.length ? parts.join("・") : "条件なし（すべて表示）";
		updatePins();
	}

	function card(e) {
		const s = summaries[e.id];
		const place = e.venue ? `${e.venue}（${e.prefecture}${e.address ?? ""}）` : `${e.prefecture}${e.address ?? ""}`;
		return h("article", {
			class: "card event", "data-id": e.id, "aria-current": e.id === selectedId ? "true" : null,
			onclick: (ev) => { if (!ev.target.closest(".star, a, button")) select(e.id, true); },
		},
			h("h3", {}, e.title),
			h("div", { class: "types" }, e.categories.map((c) => catLabel[c]).filter(Boolean).join("・")),
			e.hasInterpreter ? h("span", { class: "badge green" }, "手話通訳あり") : null,
			h("div", { class: "date" }, jpDateTime(e.startsAt)),
			h("div", { class: "org" }, e.organizer),
			h("div", {}, place),
			e.postedBy ? h("div", { class: "small muted" }, `投稿：${e.postedBy}`) : null,
			e.description ? h("p", { class: "small prewrap event-desc" }, e.description) : null,
			e.url ? h("a", { class: "small", href: e.url, target: "_blank", rel: "noopener noreferrer" }, "詳しい情報 ↗") : null,
			e.mine ? h("button", { class: "chip", type: "button", style: "margin-top:6px", onclick: () => removeEvent(e) }, "このイベントを削除") : null,
			h("div", { class: "rating-line" }, "ろう者にやさしい度　", averageText(s?.average ?? 0, s?.count ?? 0)),
			h("div", { class: "small" }, "あなたの評価"),
			starButtons(s?.myRating ?? 0, (star) => tapStar(e, star, summaries, status, apply)));
	}

	async function removeEvent(e) {
		if (!confirm(`「${e.title}」を削除しますか？`)) return;
		try {
			await userEvents.remove(e.id);
			allEvents = allEvents.filter((x) => x.id !== e.id);
			apply();
		} catch (err) { status.show(err.message || "削除できませんでした。"); }
	}

	// ---- map (Leaflet + 地理院タイル) ----
	let map = null;
	const markers = new Map();
	const NORMAL = { radius: 9, color: "#fff", weight: 2, fillColor: "#1F3A5F", fillOpacity: 0.95 };
	const SELECTED = { radius: 12, color: "#1F3A5F", weight: 3, fillColor: "#29FE92", fillOpacity: 1 };

	function initMap() {
		if (!mapEl.isConnected) return; // left the page while the map library was loading
		map = L.map(mapEl, { minZoom: 5, maxZoom: 18 });
		map.attributionControl.setPrefix(false);
		L.tileLayer("https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png", {
			minZoom: 5, maxZoom: 18,
			attribution: '出典：<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">国土地理院</a>',
		}).addTo(map);
		// Listen before the first fitBounds, so the list starts out limited to the visible area (as in the app).
		let t = null;
		map.on("moveend zoomend", () => { clearTimeout(t); t = setTimeout(() => { bounds = map.getBounds(); apply(); }, 250); });
		const located = allEvents.filter(hasLoc);
		if (located.length) map.fitBounds(L.latLngBounds(located.map((e) => [e.lat, e.lon])).pad(0.3), { maxZoom: 12 });
		else map.fitBounds([[24.0, 122.9], [45.6, 146.0]]);
		updatePins();
		if (selectId && allEvents.some((e) => e.id === selectId)) {
			select(selectId, true); // highlights it and moves the map to it
			setTimeout(() => list.querySelector(`[data-id="${CSS.escape(selectId)}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 500);
		}
	}

	function updatePins() {
		if (!map) return;
		markers.forEach((m) => m.remove());
		markers.clear();
		for (const e of allEvents.filter((x) => hasLoc(x) && passesNonMap(x))) {
			const m = L.circleMarker([e.lat, e.lon], e.id === selectedId ? SELECTED : NORMAL)
				.bindTooltip(h("span", {}, e.title, h("br"), h("span", { style: "font-weight:normal" }, jpDateTime(e.startsAt))), { className: "event-label", direction: "top", offset: [0, -8] })
				.on("click", () => select(e.id, false))
				.addTo(map);
			markers.set(e.id, m);
		}
	}

	/** Selects an event: highlights its card and pin; fromList = true also moves the map to it. */
	function select(id, fromList) {
		selectedId = id;
		for (const el of list.querySelectorAll(".event")) el.setAttribute("aria-current", String(el.dataset.id === id));
		markers.forEach((m, mid) => m.setStyle(mid === id ? SELECTED : NORMAL).setRadius(mid === id ? SELECTED.radius : NORMAL.radius));
		const m = markers.get(id);
		if (fromList && m) { map.setView(m.getLatLng(), Math.max(map.getZoom(), 13)); m.openTooltip(); }
		if (!fromList) list.querySelector(`[data-id="${CSS.escape(id)}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" });
	}

	const page = h("div", {},
		mapEl,
		h("div", { class: "list-filter-keyword" }, keyword),
		h("div", { class: "filter-bar" }, h("div", { style: "flex:1" }, h("strong", { class: "small" }, "絞り込み"), h("br"), summaryEl), toggle),
		panel, countEl,
		h("div", { class: "section", style: "padding:0 10px" }, status),
		pageHeader(k.header),
		kind === "events" ? h("div", { class: "section", style: "padding-bottom:0;text-align:right" }, h("a", { class: "btn primary", href: "#/events/new" }, "＋ イベントを作る")) : null,
		list);
	if (userLoadFailed) status.show("投稿されたイベントを読み込めませんでした。サンプルのイベントだけを表示しています。");

	apply();
	// The map library loads only on map pages; the map starts once it and the page are on screen (so it knows its size).
	loadLeaflet().then(() => requestAnimationFrame(() => requestAnimationFrame(initMap)))
		.catch(() => status.show("地図を読み込めませんでした。インターネット接続を確認して、ページを読み込み直してください。"));
	loadRatings(status).then((s) => { summaries = s; apply(); });
	return page;
}
