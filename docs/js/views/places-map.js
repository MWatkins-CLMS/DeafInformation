// 地図 (#/map): 医療, 学校, イベント and 仕事 in one page — one 国土地理院 map and one list.
//
// Above the list is a row for each of the four. Its checkbox shows or hides that kind (on the map and in
// the list); checking it also opens the row, and ▼ opens or closes it. An open row has that kind's own
// filters, the same ones its separate page had:
//   医療 / 学校   都道府県, rating, your own rating, order
//   イベント / 仕事  ろう者にやさしい度, kind of event, 手話通訳
// One keyword box searches all four. As before, moving the map limits the list to the visible area,
// tapping a pin selects its card, and tapping a card moves the map to its pin.
//
// Addresses: #/map?type=clinic|school|event|career shows only that kind (its row open);
// &category=<event category> preselects one; &select=<id> opens one place.

import { h, mount, statusBanner, starButtons, averageText, jpDateTime, chipRow, staffMark } from "../ui.js";
import { DATA } from "../data.js";
import { PLACE_LOCATIONS } from "../place-locations.js";
import { userEvents, claims, currentUser } from "../api.js";
import { tapStar, loadRatings } from "./rated.js";
import { prefectureOf, passesRating } from "./filters.js";
import { fold } from "./search.js";
import { loadLeaflet } from "../leaflet.js";
import { placeHref } from "./place.js";

const MINE_OPTIONS = [{ key: "all", label: "すべて" }, { key: "rated", label: "評価したもの" }, { key: "unrated", label: "まだ評価していないもの" }];
const SORT_OPTIONS = [{ key: "default", label: "標準" }, { key: "average", label: "評価が高い順" }, { key: "count", label: "評価の多い順" }];
const INTERP_OPTIONS = [{ key: false, label: "指定なし" }, { key: true, label: "手話通訳ありのみ" }];
const SELECTED = { radius: 12, color: "#1F3A5F", weight: 3, fillColor: "#29FE92", fillOpacity: 1, dashArray: null };

/** The four kinds, in the order of their rows. rated: 医療/学校 style; else event style. */
const KINDS = {
	clinic: { label: "医療", pin: "病院", color: "#C62828", rated: true, ratingLabel: "" },
	school: { label: "学校", pin: "学校", color: "#6A3FC1", rated: true, ratingLabel: "生徒の評価" },
	event: { label: "イベント", pin: "イベント", color: "#2F6BC8", categories: DATA.eventCategories },
	career: { label: "仕事", pin: "仕事のイベント", color: "#C76A00", categories: DATA.careerCategories },
};

function located(id) {
	const loc = PLACE_LOCATIONS[id];
	return { lat: loc?.lat ?? null, lon: loc?.lon ?? null, approx: !!loc?.approx };
}

export async function placesMapPage({ type, category, select: selectId } = {}) {
	const status = statusBanner();

	// ---- everything, as { id, kind, item, lat, lon, approx, prefecture, text } ----
	let userPosted = [];
	try { userPosted = await userEvents.list(); } catch { status.show("投稿されたイベントを読み込めませんでした。サンプルのイベントだけを表示しています。"); }
	const byStart = (a, b) => a.startsAt.localeCompare(b.startsAt);
	const catLabel = Object.fromEntries([...DATA.eventCategories, ...DATA.careerCategories].map((c) => [c.key, c.label]));
	let places = [
		...DATA.clinics.map((c) => ({ id: c.id, kind: "clinic", item: c, ...located(c.id), prefecture: prefectureOf(c.location), text: [c.name, c.doctor, c.location] })),
		...DATA.schools.map((s) => ({ id: s.id, kind: "school", item: s, ...located(s.id), prefecture: s.prefecture || prefectureOf(s.address), text: [s.name, s.teachers, s.prefecture, s.address] })),
		...[...DATA.events, ...userPosted].sort(byStart).map((e) => eventPlace(e, "event")),
		...[...DATA.careerEvents].sort(byStart).map((e) => eventPlace(e, "career")),
	];
	function eventPlace(e, kind) {
		return {
			id: e.id, kind, item: e, lat: e.lat, lon: e.lon, approx: false, prefecture: e.prefecture,
			text: [e.title, e.organizer, e.venue, e.prefecture, e.address, e.description, ...e.categories.map((c) => catLabel[c])],
		};
	}
	for (const p of places) p.folded = fold(p.text.filter(Boolean).join(" "));
	const hasLoc = (p) => p.lat !== null && p.lat !== undefined && p.lon !== null && p.lon !== undefined;

	// ---- filter state ----
	const startKind = { clinic: "clinic", school: "school", event: "event", career: "career" }[type] ?? null;
	let summaries = {};
	let verified = new Set(); // places with a ✓ 公式 profile
	let bounds = null;
	let selectedId = null;
	let words = [];
	const sub = {}; // per kind: { on, open, ...its filters }
	for (const [key, k] of Object.entries(KINDS)) {
		sub[key] = k.rated
			? { on: !startKind || startKind === key, open: startKind === key, pref: new Set(), stars: 0, mine: "all", sort: "default" }
			: { on: !startKind || startKind === key, open: startKind === key, stars: 0, cats: new Set(), interp: false };
	}
	if (category && catLabel[category]) {
		const kind = DATA.careerCategories.some((c) => c.key === category) ? "career" : "event";
		sub[kind].cats.add(category);
		if (!startKind) { for (const k of Object.keys(sub)) sub[k].on = k === kind; sub[kind].open = true; }
	}
	if (selectId) { const p = places.find((x) => x.id === selectId); if (p) sub[p.kind].on = true; }

	const passesKeyword = (p) => words.every((w) => p.folded.includes(w));
	function passesSub(p) {
		const f = sub[p.kind];
		if (!f.on || !passesKeyword(p)) return false;
		const s = summaries[p.id];
		if (KINDS[p.kind].rated) {
			return (f.pref.size === 0 || f.pref.has(p.prefecture)) && passesRating(s, f.stars) &&
				(f.mine === "all" || (f.mine === "rated") === !!s?.myRating);
		}
		return passesRating(s, f.stars) && (!f.interp || p.item.hasInterpreter) &&
			(f.cats.size === 0 || p.item.categories.some((c) => f.cats.has(c)));
	}
	const inView = (p) => !bounds || !hasLoc(p) || bounds.contains([p.lat, p.lon]);

	// ---- the rows ----
	const keyword = h("input", {
		class: "search", type: "search", autocomplete: "off",
		placeholder: "名前・地域・先生・主催者で探す（例：歯科、大阪、手話カフェ）", "aria-label": "地図の場所をキーワードで絞り込む",
		oninput: () => { words = fold(keyword.value).split(/\s+/).filter(Boolean); refreshAllRows(); apply(); },
	});
	const rowEls = {};
	for (const [key, k] of Object.entries(KINDS)) rowEls[key] = kindRow(key, k);

	function kindRow(key, k) {
		const f = sub[key];
		const panelId = `subfilters-${key}`;
		// The colour circle and name switch this kind on and off (filled circle: shown; empty ring: hidden)
		const check = h("button", {
			type: "button", class: "kind-switch", id: `kind-${key}`, style: `--dot:${k.color}`,
			onclick: () => { f.on = !f.on; f.open = f.on; refreshRow(); apply(); },
		}, h("i", { class: "kind-dot", "aria-hidden": "true" }), k.label);
		const summary = h("span", { class: "kind-summary" });
		const toggle = h("button", {
			class: "kind-toggle", type: "button", "aria-controls": panelId, "aria-label": `${k.label}の絞り込みを開く`,
			onclick: () => { f.open = !f.open; refreshRow(); },
		}, "▼");
		const chips = [];
		/**
		 * A row of chips. With spec(value) (the filter's name, e.g. "p:大阪府", or null for "no filter" options),
		 * each selected chip gets a これだけ button: keep only that filter and remove all the others.
		 */
		const group = (title, options, isOn, onToggle, spec) => {
			const row = chipRow(options, isOn, (v) => { onToggle(v); chips.forEach((c) => c.refresh()); refreshRow(); apply(); }, `${k.label}：${title}`);
			chips.push(row);
			if (spec) {
				const buttons = [...row.el.children];
				const extras = options.map((o, i) => {
					if (!spec(o.key)) return null;
					const b = h("button", {
						class: "only-btn", type: "button",
						title: `「${o.label}」だけを残して、ほかの絞り込みをすべて外す`, "aria-label": `「${o.label}」だけで絞り込む（ほかの条件をすべて外す）`,
						onclick: () => keepOnly(key, spec(o.key)),
					}, "これだけ");
					buttons[i].after(b);
					return b;
				});
				chips.push({ refresh: () => extras.forEach((b, i) => { if (b) b.hidden = !isOn(options[i].key) || !hasOtherFilters(key, spec(options[i].key)); }) });
			}
			return [h("h4", {}, title), row.el];
		};
		/** The minimum rating as a slider: すべて, ★1以上 … ★5, with marks under the stops (tapping one picks it). */
		const starSlider = (title) => {
			const id = `${key}-stars`;
			const name = h("strong", {});
			const input = h("input", { type: "range", id, min: 0, max: 5, step: 1, value: f.stars, oninput: () => setStars(Number(input.value)) });
			const marks = [0, 1, 2, 3, 4, 5].map((i) => h("button", {
				type: "button", class: "stop", tabindex: -1, "aria-hidden": "true", style: `left:${i * 20}%`, onclick: () => setStars(i),
			}, i ? `★${i}` : "すべて"));
			function show() {
				const v = f.stars;
				input.value = v;
				name.textContent = v === 0 ? "すべて" : v === 5 ? "★5" : `★${v}以上`;
				input.setAttribute("aria-valuetext", name.textContent);
				marks.forEach((m, i) => m.classList.toggle("on", i === v));
			}
			function setStars(v) { f.stars = v; show(); refreshRow(); apply(); }
			const only = h("button", {
				class: "only-btn", type: "button", title: "この評価の条件だけを残して、ほかの絞り込みをすべて外す",
				onclick: () => keepOnly(key, `s:${f.stars}`),
			}, "これだけ");
			chips.push({ refresh: show }, { refresh: () => { only.hidden = !f.stars || !hasOtherFilters(key, `s:${f.stars}`); } }); // so この条件をクリア resets it too
			show();
			return [h("h4", {}, h("label", { for: id }, `${title}：`, name), " ", only),
				h("div", { class: "level-box star-slider" }, input, h("div", { class: "size-stops" }, marks))];
		};
		// The row's filters, shown below the rows (full width) while the row is open
		const panel = h("section", { class: "kind-panel", id: panelId, "aria-label": `${k.label}の絞り込み` },
			h("div", { class: "kind-panel-title" }, h("i", { class: "kind-dot", style: `background:${k.color}` }), `${k.label}の絞り込み`,
				h("button", { class: "kind-panel-close", type: "button", "aria-label": `${k.label}の絞り込みを閉じる`, onclick: () => { f.open = false; refreshRow(); toggle.focus(); } }, "✕")),
			k.rated ? [
				group("都道府県（複数選択できます）", [...new Set(places.filter((p) => p.kind === key).map((p) => p.prefecture).filter(Boolean))].map((v) => ({ key: v, label: v })),
					(v) => f.pref.has(v), (v) => (f.pref.has(v) ? f.pref.delete(v) : f.pref.add(v)), (v) => `p:${v}`),
				starSlider(k.ratingLabel || "評価"),
				group("あなたの評価", MINE_OPTIONS, (v) => v === f.mine, (v) => { f.mine = v; }, (v) => (v === "all" ? null : `m:${v}`)),
				group("並び順", SORT_OPTIONS, (v) => v === f.sort, (v) => { f.sort = v; }),
			].flat() : [
				starSlider("ろう者にやさしい度"),
				group("イベントの種類（複数選択できます）", k.categories, (v) => f.cats.has(v), (v) => (f.cats.has(v) ? f.cats.delete(v) : f.cats.add(v)), (v) => `c:${v}`),
				group("手話通訳", INTERP_OPTIONS, (v) => v === f.interp, (v) => { f.interp = v; }, (v) => (v ? "i:true" : null)),
			].flat(),
			h("button", { class: "chip", type: "button", style: "margin-top:4px", onclick: () => { clearSub(key); chips.forEach((c) => c.refresh()); refreshRow(); apply(); } }, "この条件をクリア"));
		// これだけ on the row: show only this kind, with no other filters
		const onlyKind = h("button", {
			class: "only-btn", type: "button",
			title: `${k.label}だけを表示して、ほかの絞り込みをすべて外す`, "aria-label": `${k.label}だけを表示する（ほかの条件をすべて外す）`,
			onclick: () => keepOnly(key, null),
		}, "これだけ");
		const el = h("div", { class: "kind-row" },
			h("div", { class: "kind-head" },
				check,
				toggle,
				summary,
				onlyKind));
		el.panel = panel;
		function refreshRow() {
			check.setAttribute("aria-pressed", String(f.on));
			check.title = f.on ? `${k.label}を地図と一覧から外す` : `${k.label}を地図と一覧に表示する`;
			panel.hidden = !f.open;
			toggle.textContent = f.open ? "▲" : "▼";
			toggle.setAttribute("aria-expanded", String(f.open));
			toggle.setAttribute("aria-label", `${k.label}の絞り込みを${f.open ? "閉じる" : "開く"}`);
			el.classList.toggle("off", !f.on);
			el.classList.toggle("open", f.open);
			summary.textContent = subSummary(key);
			onlyKind.hidden = !f.on || !hasOtherFilters(key, null);
		}
		el.refresh = refreshRow;
		el.refreshChips = () => chips.forEach((c) => c.refresh());
		refreshRow();
		return el;
	}

	/** This kind's filters by name: "p:大阪府", "s:3", "m:rated", "c:social", "i:true" (not 並び順, which only orders). */
	function specsOf(key) {
		const f = sub[key];
		return KINDS[key].rated
			? [...[...f.pref].map((v) => `p:${v}`), f.stars ? `s:${f.stars}` : null, f.mine !== "all" ? `m:${f.mine}` : null].filter(Boolean)
			: [...[...f.cats].map((v) => `c:${v}`), f.stars ? `s:${f.stars}` : null, f.interp ? "i:true" : null].filter(Boolean);
	}

	/** Whether anything besides keep (in this kind) narrows the list: so a これだけ button would change something. */
	function hasOtherFilters(key, keep) {
		return words.length > 0 || Object.entries(sub).some(([k, f]) => k !== key && f.on) || specsOf(key).some((s) => s !== keep);
	}

	/**
	 * これだけ: removes every filter except one. The other kinds are switched off, the keyword is emptied and this kind's
	 * other filters are cleared; then keep (a name from specsOf, or null for "just this kind") is put back.
	 * The map then zooms to what is left, so the area shown doesn't hide any of it.
	 */
	function keepOnly(key, keep) {
		for (const k of Object.keys(sub)) {
			clearSub(k);
			sub[k].on = k === key;
			sub[k].open = k === key && !!keep;
		}
		keyword.value = "";
		words = [];
		if (keep) {
			const f = sub[key], [type, value] = [keep.slice(0, 1), keep.slice(2)];
			if (type === "p") f.pref.add(value);
			else if (type === "c") f.cats.add(value);
			else if (type === "s") f.stars = Number(value);
			else if (type === "m") f.mine = value;
			else if (type === "i") f.interp = true;
		}
		refreshAllRows();
		const left = places.filter((p) => hasLoc(p) && passesSub(p));
		if (map && left.length) {
			map.fitBounds(L.latLngBounds(left.map((p) => [p.lat, p.lon])).pad(0.3), { maxZoom: 12 });
			bounds = null; // list everything that is left until the map is moved again
		}
		apply();
	}

	function refreshAllRows() {
		for (const r of Object.values(rowEls)) { r.refresh(); r.refreshChips(); }
	}

	function clearSub(key) {
		const f = sub[key];
		if (KINDS[key].rated) Object.assign(f, { pref: new Set(), stars: 0, mine: "all", sort: "default" });
		else Object.assign(f, { stars: 0, cats: new Set(), interp: false });
	}

	function subSummary(key) {
		const f = sub[key], k = KINDS[key];
		const parts = [];
		if (k.rated) {
			parts.push(...f.pref);
			if (f.stars) parts.push(f.stars === 5 ? "★5" : `★${f.stars}以上`);
			if (f.mine !== "all") parts.push(MINE_OPTIONS.find((o) => o.key === f.mine).label);
			if (f.sort !== "default") parts.push(SORT_OPTIONS.find((o) => o.key === f.sort).label);
		} else {
			if (f.stars) parts.push(f.stars === 5 ? "★5" : `★${f.stars}以上`);
			for (const c of k.categories) if (f.cats.has(c.key)) parts.push(c.label);
			if (f.interp) parts.push("手話通訳あり");
		}
		return parts.join("・");
	}

	// ---- the list: one section per kind that is shown ----
	const countEl = h("div", { class: "result-count", "aria-live": "polite" });
	const list = h("div", {});

	function apply() {
		refreshAllRows(); // これだけ buttons show only where they would change something
		const sections = [];
		let total = 0, shown = 0;
		for (const [key, k] of Object.entries(KINDS)) {
			const all = places.filter((p) => p.kind === key);
			let matches = all.filter((p) => passesSub(p) && inView(p));
			if (!sub[key].on) continue;
			total += all.length;
			shown += matches.length;
			if (k.rated && sub[key].sort !== "default") matches = sortRated(matches, sub[key].sort);
			sections.push(h("section", { class: "kind-section", "aria-labelledby": `list-${key}` },
				h("div", { class: "kind-section-head" },
					h("h2", { id: `list-${key}` }, h("i", { class: "kind-dot", style: `background:${k.color}` }), `${k.label}（${matches.length}件）`),
					key === "event" ? h("a", { class: "btn primary", href: "#/events/new" }, "＋ イベントを作る") : null),
				matches.length ? matches.map((p) => (k.rated ? ratedCard(p) : eventCard(p))) : h("p", { class: "empty" }, "条件に合うものはありません")));
		}
		mount(list, sections.length ? sections : h("p", { class: "empty" }, "上の「医療・学校・イベント・仕事」から、見たいものにチェックを入れてください。"));
		countEl.textContent = `${total}件中 ${shown}件を表示` + (bounds ? "（地図の表示範囲内。オンラインなど場所のないものは常に表示）" : "");
		updatePins();
	}

	function sortRated(items, sort) {
		const avg = (p) => (summaries[p.id]?.count ? summaries[p.id].average : -1);
		const cnt = (p) => summaries[p.id]?.count ?? 0;
		return [...items].sort(sort === "average" ? (a, b) => avg(b) - avg(a) || cnt(b) - cnt(a) : (a, b) => cnt(b) - cnt(a) || avg(b) - avg(a));
	}

	const cardAttrs = (p) => ({
		class: "card event place", "data-id": p.id, "aria-current": p.id === selectedId ? "true" : null,
		onclick: (ev) => { if (!ev.target.closest(".star, a, button")) select(p.id, true); },
	});
	const officialMark = (p) => (verified.has(p.id) ? h("span", { class: "official-mark", title: "この場所の関係者であることを、マノリンクが確認しました" }, "✓ 公式") : null);
	const where = (p) => (p.approx ? h("span", { class: "small muted" }, "（地図はおおよその場所）") : null);

	/** 医療 / 学校 card. */
	function ratedCard(p) {
		const c = p.item, s = summaries[p.id], k = KINDS[p.kind];
		const lines = p.kind === "clinic"
			? [h("h3", {}, h("a", { href: placeHref(p.id) }, c.name), " ", officialMark(p)), h("div", { style: "font-style:italic" }, c.doctor), h("div", {}, c.location, where(p))]
			: [h("h3", {}, h("a", { href: placeHref(p.id) }, c.name), " ", officialMark(p)), h("div", { style: "font-style:italic" }, c.teachers), h("div", {}, c.prefecture + (c.address || ""), where(p))];
		return h("article", cardAttrs(p),
			lines,
			h("div", { class: "rating-line" }, k.ratingLabel, k.ratingLabel ? "　" : "", averageText(s?.average ?? 0, s?.count ?? 0)),
			h("div", { class: "small" }, "あなたの評価"),
			starButtons(s?.myRating ?? 0, (star) => tapStar(c, star, summaries, status, apply)),
			profileLink(p));
	}

	/** 詳しく・口コミ → the place's profile page */
	const profileLink = (p) => h("a", { class: "chip-link profile-link", href: placeHref(p.id) }, "詳しく・口コミを見る →");

	/** イベント / 仕事 card (as on the old イベント and 仕事 pages). */
	function eventCard(p) {
		const e = p.item, s = summaries[p.id];
		const place = e.venue ? `${e.venue}（${e.prefecture}${e.address ?? ""}）` : `${e.prefecture}${e.address ?? ""}`;
		return h("article", cardAttrs(p),
			h("h3", {}, h("a", { href: placeHref(p.id) }, e.title), " ", officialMark(p)),
			h("div", { class: "types" }, e.categories.map((c) => catLabel[c]).filter(Boolean).join("・")),
			e.hasInterpreter ? h("span", { class: "badge green" }, "手話通訳あり") : null,
			h("div", { class: "date" }, jpDateTime(e.startsAt)),
			h("div", { class: "org" }, e.organizer),
			h("div", {}, place),
			e.postedBy ? h("div", { class: "small muted" }, `投稿：${e.postedBy} `, staffMark(e)) : null,
			e.description ? h("p", { class: "small prewrap event-desc" }, e.description) : null,
			e.url ? h("a", { class: "small", href: e.url, target: "_blank", rel: "noopener noreferrer" }, "詳しい情報 ↗") : null,
			e.mine && currentUser() ? h("button", { class: "chip", type: "button", style: "margin-top:6px", onclick: () => removeEvent(p) }, "このイベントを削除") : null,
			h("div", { class: "rating-line" }, "ろう者にやさしい度　", averageText(s?.average ?? 0, s?.count ?? 0)),
			h("div", { class: "small" }, "あなたの評価"),
			starButtons(s?.myRating ?? 0, (star) => tapStar(e, star, summaries, status, apply)),
			profileLink(p));
	}

	async function removeEvent(p) {
		if (!confirm(`「${p.item.title}」を削除しますか？`)) return;
		try {
			await userEvents.remove(p.id);
			places = places.filter((x) => x.id !== p.id);
			apply();
		} catch (err) { status.show(err.message || "削除できませんでした。"); }
	}

	// ---- map ----
	let map = null;
	const markers = new Map();
	const mapEl = h("div", { class: "map tall", role: "application", "aria-label": "医療・学校・イベント・仕事の地図。地図を動かすと、表示範囲のものだけが下の一覧に表示されます。" });
	const pinStyle = (p) => (p.id === selectedId ? SELECTED
		: { radius: 9, color: "#fff", weight: 2, fillColor: KINDS[p.kind].color, fillOpacity: 0.95, dashArray: p.approx ? "3 3" : null });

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
		const shown = places.filter((p) => hasLoc(p) && sub[p.kind].on);
		const fit = shown.length ? shown : places.filter(hasLoc);
		if (fit.length) map.fitBounds(L.latLngBounds(fit.map((p) => [p.lat, p.lon])).pad(0.3), { maxZoom: 12 });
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
		for (const p of places.filter((x) => hasLoc(x) && passesSub(x))) {
			const name = p.item.title ?? p.item.name;
			const label = p.item.startsAt ? h("span", {}, name, h("br"), h("span", { style: "font-weight:normal" }, jpDateTime(p.item.startsAt))) : h("span", {}, name);
			const m = L.circleMarker([p.lat, p.lon], pinStyle(p))
				.bindTooltip(h("span", {}, h("span", { style: `color:${KINDS[p.kind].color}` }, `${KINDS[p.kind].pin}　`), label), { className: "event-label", direction: "top", offset: [0, -8] })
				.on("click", () => select(p.id, false))
				.addTo(map);
			markers.set(p.id, m);
		}
	}

	/** Selects a place: highlights its card and pin; fromList = true also moves the map to it. */
	function select(id, fromList) {
		selectedId = id;
		for (const el of list.querySelectorAll(".place")) el.setAttribute("aria-current", String(el.dataset.id === id));
		markers.forEach((m, mid) => {
			const st = pinStyle(places.find((x) => x.id === mid));
			m.setStyle(st).setRadius(st.radius);
			if (mid === id) m.bringToFront();
		});
		const m = markers.get(id);
		if (fromList && m) { map.setView(m.getLatLng(), Math.max(map.getZoom(), 13)); m.openTooltip(); }
		if (!fromList) list.querySelector(`[data-id="${CSS.escape(id)}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" });
	}

	const legend = h("div", { class: "map-legend", "aria-hidden": "true" },
		Object.values(KINDS).map((k) => h("span", {}, h("i", { style: `background:${k.color}` }), k.pin)),
		h("span", {}, h("i", { class: "approx" }), "おおよその場所"));

	// Desktop: filters and list on the left, the map on the right (staying in view). Phones: map on top, as before.
	const page = h("div", { class: "map-layout" },
		h("div", { class: "map-main" }, mapEl, legend),
		h("div", { class: "map-side" },
			h("div", { class: "section", style: "padding:0 10px" }, status),
			h("div", { class: "map-filters", role: "search", "aria-label": "地図の絞り込み" },
				h("div", { class: "list-filter-keyword" }, keyword),
				h("div", { class: "kind-rows" }, Object.values(rowEls)),
				h("div", { class: "kind-panels" }, Object.values(rowEls).map((r) => r.panel)),
				countEl),
			list));

	apply();
	loadLeaflet().then(() => requestAnimationFrame(() => requestAnimationFrame(initMap)))
		.catch(() => status.show("地図を読み込めませんでした。インターネット接続を確認して、ページを読み込み直してください。"));
	loadRatings(status).then((s) => { summaries = s; apply(); });
	claims.verified().then((ids) => { verified = new Set(ids); if (ids.length) apply(); }, () => { /* just no ✓ marks */ });
	return page;
}
