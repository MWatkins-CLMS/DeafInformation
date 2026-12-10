// 地図で探す (#/map): hospitals (医療), schools (学校), events (イベント, including ones posted by users) and
// work events (仕事) on one 国土地理院 map, with a pin colour for each kind.
// Filters: kind, prefecture and keyword. As on the イベント page, moving the map limits the list to the
// visible area, tapping a pin selects its card, and tapping a card moves the map to its pin.
//   #/map?type=clinic|school|event|career  starts with one kind selected;  ?select=<id> opens one place.

import { h, mount, pageHeader, statusBanner, averageText, jpDateTime } from "../ui.js";
import { DATA } from "../data.js";
import { PLACE_LOCATIONS } from "../place-locations.js";
import { userEvents } from "../api.js";
import { loadRatings } from "./rated.js";
import { listFilter, prefectureOf } from "./filters.js";
import { loadLeaflet } from "../leaflet.js";

/** The kinds of place, with their pin colour and the page that has their full details. */
const KINDS = {
	clinic: { label: "病院", color: "#C62828", page: () => "#/medicine" },
	school: { label: "学校", color: "#6A3FC1", page: () => "#/school" },
	event: { label: "イベント", color: "#1F3A5F", page: (id) => `#/events?select=${encodeURIComponent(id)}` },
	career: { label: "仕事のイベント", color: "#C76A00", page: (id) => `#/career?select=${encodeURIComponent(id)}` },
};
const SELECTED = { radius: 12, color: "#1F3A5F", weight: 3, fillColor: "#29FE92", fillOpacity: 1, dashArray: null };

const eventCat = Object.fromEntries([...DATA.eventCategories, ...DATA.careerCategories].map((c) => [c.key, c.label]));

/** Everything as one list of places: { id, kind, name, lines[], place, prefecture, lat, lon, approx, text }. */
function collect(userPosted) {
	const out = [];
	for (const c of DATA.clinics) {
		const loc = PLACE_LOCATIONS[c.id];
		out.push({
			id: c.id, kind: "clinic", name: c.name, lines: [c.doctor ? `${c.doctor} 先生` : ""], place: c.location,
			prefecture: prefectureOf(c.location), lat: loc?.lat ?? null, lon: loc?.lon ?? null, approx: !!loc?.approx,
		});
	}
	for (const s of DATA.schools) {
		const loc = PLACE_LOCATIONS[s.id];
		out.push({
			id: s.id, kind: "school", name: s.name, lines: [s.teachers], place: `${s.prefecture ?? ""}${s.address ?? ""}`,
			prefecture: s.prefecture || prefectureOf(s.address), lat: loc?.lat ?? null, lon: loc?.lon ?? null, approx: !!loc?.approx,
		});
	}
	const events = (list, kind) => list.map((e) => ({
		id: e.id, kind, name: e.title,
		lines: [jpDateTime(e.startsAt), e.organizer, e.categories.map((c) => eventCat[c]).filter(Boolean).join("・")],
		place: e.venue ? `${e.venue}（${e.prefecture}${e.address ?? ""}）` : `${e.prefecture}${e.address ?? ""}`,
		prefecture: e.online ? "" : (prefectureOf(e.prefecture) || prefectureOf(e.address)), lat: e.lat, lon: e.lon, approx: false,
		interpreter: e.hasInterpreter,
	}));
	out.push(...events([...DATA.events, ...userPosted], "event"), ...events(DATA.careerEvents, "career"));
	for (const p of out) p.text = [KINDS[p.kind].label, p.name, ...p.lines, p.place].join(" ");
	return out;
}

export async function placesMapPage(startType, selectId) {
	const status = statusBanner();
	let userPosted = [];
	try { userPosted = await userEvents.list(); } catch { status.show("投稿されたイベントを読み込めませんでした。サンプルのイベントだけを表示しています。"); }
	const places = collect(userPosted);
	const hasLoc = (p) => p.lat !== null && p.lat !== undefined && p.lon !== null && p.lon !== undefined;

	let bounds = null;
	let summaries = {};
	let selectedId = null;

	const prefOptions = [...new Set(places.map((p) => p.prefecture).filter(Boolean))].map((v) => ({ key: v, label: v }));
	const filter = listFilter({
		name: "場所", placeholder: "名前・地域・先生・主催者で探す（例：歯科、大阪、手話）",
		groups: [
			{ key: "kind", title: "種類", multi: true, options: Object.entries(KINDS).map(([key, k]) => ({ key, label: k.label })) },
			{ key: "pref", title: "都道府県", multi: true, options: prefOptions },
		],
		onChange: () => apply(),
	});
	if (startType && KINDS[startType]) filter.state.kind.add(startType);

	const passes = (p) => filter.keywordMatches(p.text) &&
		(filter.state.kind.size === 0 || filter.state.kind.has(p.kind)) &&
		(filter.state.pref.size === 0 || filter.state.pref.has(p.prefecture));

	const list = h("div", {});
	const legend = h("div", { class: "map-legend", "aria-hidden": "true" },
		Object.values(KINDS).map((k) => h("span", {}, h("i", { style: `background:${k.color}` }), k.label)),
		h("span", {}, h("i", { class: "approx" }), "おおよその場所"));

	function apply() {
		const matches = places.filter((p) => passes(p) && (!bounds || !hasLoc(p) || bounds.contains([p.lat, p.lon])));
		filter.report(places.length, matches.length, bounds ? "（地図の表示範囲内。場所のないものは常に表示）" : "");
		mount(list, matches.length ? matches.map(card) : h("p", { class: "empty" }, "条件に合う場所はありません"));
		updatePins();
	}

	function card(p) {
		const k = KINDS[p.kind];
		const s = summaries[p.id];
		return h("article", {
			class: "card event place", "data-id": p.id, "aria-current": p.id === selectedId ? "true" : null,
			onclick: (ev) => { if (!ev.target.closest("a, button")) select(p.id, true); },
		},
			h("span", { class: "kind-badge", style: `background:${k.color}` }, k.label),
			p.interpreter ? h("span", { class: "badge green", style: "margin-left:6px" }, "手話通訳あり") : null,
			h("h3", {}, p.name),
			p.lines.filter(Boolean).map((l) => h("div", { class: "small" }, l)),
			h("div", {}, p.place, p.approx ? h("span", { class: "small muted" }, "（地図はおおよその場所）") : null,
				!hasLoc(p) ? h("span", { class: "small muted" }, "（地図に表示する場所がありません）") : null),
			h("div", { class: "rating-line small" }, averageText(s?.average ?? 0, s?.count ?? 0)),
			h("a", { class: "small", href: k.page(p.id) }, `${k.label}のページで見る・評価する →`));
	}

	// ---- map ----
	let map = null;
	const markers = new Map();
	const mapEl = h("div", { class: "map tall", role: "application", "aria-label": "病院・学校・イベントの地図。地図を動かすと、表示範囲の場所だけが下の一覧に表示されます。" });
	const pinStyle = (p) => p.id === selectedId ? SELECTED
		: { radius: 9, color: "#fff", weight: 2, fillColor: KINDS[p.kind].color, fillOpacity: 0.95, dashArray: p.approx ? "3 3" : null };

	function initMap() {
		if (!mapEl.isConnected) return;
		map = L.map(mapEl, { minZoom: 5, maxZoom: 18 });
		map.attributionControl.setPrefix(false);
		L.tileLayer("https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png", {
			minZoom: 5, maxZoom: 18,
			attribution: '出典：<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">国土地理院</a>',
		}).addTo(map);
		let t = null;
		map.on("moveend zoomend", () => { clearTimeout(t); t = setTimeout(() => { bounds = map.getBounds(); apply(); }, 250); });
		const located = places.filter(hasLoc);
		if (located.length) map.fitBounds(L.latLngBounds(located.map((p) => [p.lat, p.lon])).pad(0.3), { maxZoom: 12 });
		else map.fitBounds([[24.0, 122.9], [45.6, 146.0]]);
		updatePins();
		if (selectId && places.some((p) => p.id === selectId)) {
			select(selectId, true);
			setTimeout(() => list.querySelector(`[data-id="${CSS.escape(selectId)}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 500);
		}
	}

	function updatePins() {
		if (!map) return;
		markers.forEach((m) => m.remove());
		markers.clear();
		for (const p of places.filter((x) => hasLoc(x) && passes(x))) {
			const m = L.circleMarker([p.lat, p.lon], pinStyle(p))
				.bindTooltip(h("span", {}, `${KINDS[p.kind].label}：${p.name}`), { className: "event-label", direction: "top", offset: [0, -8] })
				.on("click", () => select(p.id, false))
				.addTo(map);
			markers.set(p.id, m);
		}
	}

	function select(id, fromList) {
		selectedId = id;
		for (const el of list.querySelectorAll(".place")) el.setAttribute("aria-current", String(el.dataset.id === id));
		markers.forEach((m, mid) => { const p = places.find((x) => x.id === mid); m.setStyle(pinStyle(p)); m.setRadius(pinStyle(p).radius); if (mid === id) m.bringToFront(); });
		const m = markers.get(id);
		if (fromList && m) { map.setView(m.getLatLng(), Math.max(map.getZoom(), 13)); m.openTooltip(); }
		if (!fromList) list.querySelector(`[data-id="${CSS.escape(id)}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" });
	}

	const page = h("div", {},
		pageHeader("地図で探す", "病院・学校・イベント・仕事のイベントを、1つの地図で探せます"),
		mapEl, legend,
		h("div", { class: "section", style: "padding:0 10px" }, status),
		filter.el,
		list);

	loadLeaflet().then(() => requestAnimationFrame(() => requestAnimationFrame(initMap)))
		.catch(() => status.show("地図を読み込めませんでした。インターネット接続を確認して、ページを読み込み直してください。"));
	loadRatings(status).then((s) => { summaries = s; apply(); });
	return page;
}
