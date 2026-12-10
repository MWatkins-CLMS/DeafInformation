// 都道府県: the clickable prefecture map on the 行政 page, and a page for each prefecture (#/gov/pref/<slug>).
// The prefecture pages are samples: they give general guidance with the prefecture's name, its office's
// official site, and what this site has there (hospitals, schools, events). Each prefecture's own
// services and offices are to be added later.

import { h, pageHeader, jpDateTime } from "../ui.js";
import { DATA } from "../data.js";
import { PREFECTURES, REGIONS, prefectureBySlug, officeName } from "../prefectures.js";
import { prefectureOf } from "./filters.js";

const NS = "http://www.w3.org/2000/svg";
const TILE = 34, GAP = 3, STEP = TILE + GAP;
const svg = (tag, attrs = {}, ...children) => {
	const el = document.createElementNS(NS, tag);
	for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
	el.append(...children);
	return el;
};

/**
 * The tile map: one link per prefecture. current (optional): the slug to highlight.
 * map.showRegion(key) shows only that region's prefectures and zooms in on them (null: all of Japan).
 * The map keeps the shape of the whole of Japan, so the page doesn't move when the region changes.
 */
export function prefectureMap(current) {
	const cols = Math.max(...PREFECTURES.map((p) => p.x + p.w));
	const rows = Math.max(...PREFECTURES.map((p) => p.y + p.h));
	const full = [0, 0, cols * STEP - GAP, rows * STEP - GAP];
	const map = svg("svg", {
		class: "pref-map", viewBox: full.join(" "), role: "group", style: `aspect-ratio: ${full[2]} / ${full[3]}`,
		"aria-label": "日本の都道府県の地図。都道府県を選ぶと、その行政情報のページを開きます。",
	});
	const tiles = new Map(); // slug -> <a>
	for (const p of PREFECTURES) {
		const w = p.w * STEP - GAP, ht = p.h * STEP - GAP;
		const link = svg("a", { href: `#/gov/pref/${p.slug}`, class: `pref-tile region-${p.region}`, "aria-label": p.name },
			svg("title", {}, p.name),
			svg("rect", { x: p.x * STEP, y: p.y * STEP, width: w, height: ht, rx: 5 }),
			svg("text", {
				x: p.x * STEP + w / 2, y: p.y * STEP + ht / 2, "text-anchor": "middle", "dominant-baseline": "central",
				"font-size": p.short.length >= 3 ? 10.5 : 13, "aria-hidden": "true",
			}, p.short));
		if (p.slug === current) link.setAttribute("aria-current", "page");
		tiles.set(p.slug, link);
		map.append(link);
	}

	let view = full.slice(), animation = 0;
	map.showRegion = (region) => {
		const shown = PREFECTURES.filter((p) => !region || p.region === region);
		for (const p of PREFECTURES) tiles.get(p.slug).classList.toggle("pref-hidden", !shown.includes(p));
		// The region's tiles, with a margin; never zoomed in more than 4 tiles wide or 3 high (北海道 alone).
		let x0 = Math.min(...shown.map((p) => p.x)), y0 = Math.min(...shown.map((p) => p.y));
		let x1 = Math.max(...shown.map((p) => p.x + p.w)), y1 = Math.max(...shown.map((p) => p.y + p.h));
		const grow = (a, b, min) => { const extra = Math.max(0, min - (b - a)) / 2; return [a - extra, b + extra]; };
		[x0, x1] = grow(x0 - 0.3, x1 + 0.3, 4);
		[y0, y1] = grow(y0 - 0.3, y1 + 0.3, 3);
		const target = region ? [x0 * STEP, y0 * STEP, (x1 - x0) * STEP - GAP, (y1 - y0) * STEP - GAP] : full;
		// Glide to the new view (instantly if the visitor prefers less motion).
		const from = view.slice(), start = performance.now();
		const duration = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 300;
		cancelAnimationFrame(animation);
		const step = (now) => {
			const t = duration ? Math.min(1, (now - start) / duration) : 1;
			const e = 1 - (1 - t) ** 3;
			view = from.map((v, i) => v + (target[i] - v) * e);
			map.setAttribute("viewBox", view.join(" "));
			if (t < 1) animation = requestAnimationFrame(step);
		};
		animation = requestAnimationFrame(step);
	};
	return map;
}

/** A drop-down of all 47 (by region) that opens the chosen prefecture's page. */
export function prefectureSelect(current, id = "pref-select") {
	const select = h("select", {
		id, onchange: () => { if (select.value) location.hash = `#/gov/pref/${select.value}`; },
	},
		h("option", { value: "" }, "都道府県を選ぶ"),
		REGIONS.map((r) => h("optgroup", { label: r.label },
			PREFECTURES.filter((p) => p.region === r.key).map((p) => h("option", { value: p.slug, selected: p.slug === current }, p.name)))));
	return h("div", { class: "pref-select" }, h("label", { for: id }, "リストから選ぶ"), select);
}

/** The card beside the 行政 hero banner: the map, and a region picker that narrows it to one 地方. */
export function prefectureMapCard() {
	const map = prefectureMap();
	const status = h("p", { class: "visually-hidden", "aria-live": "polite" });
	const region = h("select", {
		id: "region-select",
		onchange: () => {
			const r = REGIONS.find((x) => x.key === region.value);
			map.showRegion(r?.key ?? null);
			const count = r ? PREFECTURES.filter((p) => p.region === r.key).length : PREFECTURES.length;
			status.textContent = r ? `地図に${r.label}地方の${count}の都道府県を表示しています。` : "地図に全国の都道府県を表示しています。";
		},
	},
		h("option", { value: "" }, "全国（すべて）"),
		REGIONS.map((r) => h("option", { value: r.key }, `${r.label}（${PREFECTURES.filter((p) => p.region === r.key).length}）`)));
	return h("section", { class: "pref-card", "aria-labelledby": "pref-card-title" },
		h("h2", { id: "pref-card-title" }, "都道府県の行政情報"),
		h("p", { class: "small" }, "地図の都道府県を選ぶと、その都道府県の窓口や支援の案内を見られます。"),
		map,
		h("div", { class: "pref-legend", "aria-hidden": "true" },
			REGIONS.map((r) => h("span", {}, h("i", { class: `region-${r.key}` }), r.label))),
		h("div", { class: "pref-select" }, h("label", { for: "region-select" }, "地方から選ぶ"), region),
		status);
}

// ---- one prefecture's page ----

export function prefecturePage(slug) {
	const p = prefectureBySlug(slug);
	if (!p) return h("p", { class: "empty", "data-title": "ページが見つかりません" }, "この都道府県のページは見つかりませんでした。");
	const region = REGIONS.find((r) => r.key === p.region).label;
	const office = officeName(p);
	const domain = new URL(p.url).hostname;
	const index = PREFECTURES.indexOf(p);
	const prev = PREFECTURES[(index + 46) % 47], next = PREFECTURES[(index + 1) % 47];

	const section = (title, ...body) => h("section", { class: "card pref-section" }, h("h3", {}, title), ...body);
	const topicLink = (label, href) => h("a", { class: "chip-link", href }, label, " →");

	// What this site has in the prefecture
	const here = [
		...DATA.clinics.filter((c) => prefectureOf(c.location) === p.name).map((c) => ["病院", c.name, c.location, c.id]),
		...DATA.schools.filter((s) => (s.prefecture || prefectureOf(s.address)) === p.name).map((s) => ["学校", s.name, `${s.prefecture}${s.address ?? ""}`, s.id]),
		...DATA.events.filter((e) => e.prefecture === p.name).map((e) => ["イベント", e.title, jpDateTime(e.startsAt), e.id]),
		...DATA.careerEvents.filter((e) => e.prefecture === p.name).map((e) => ["仕事のイベント", e.title, jpDateTime(e.startsAt), e.id]),
	];

	return h("div", { "data-title": p.name },
		pageHeader(p.name, `${region}地方　${office}所在地：${p.capital}`),
		h("div", { class: "section pref-page" },
			h("p", { class: "notice" }, `このページはサンプルです。内容は全国共通の一般的な案内です。${p.name}の制度や窓口の名前・受付時間は、${p.name}の公式サイトやお住まいの市区町村で確認してください。`),

			section(`${p.name}の公式サイト`,
				h("p", {}, `${p.name}（${office}）の公式サイトです。「障害福祉」「聴覚障害」「手話」などで検索すると、${p.name}の案内が見つかります。`),
				h("a", { class: "btn primary", href: p.url, target: "_blank", rel: "noopener", "aria-label": `${p.name}の公式サイトを開く（新しいタブ）` }, `${p.name}の公式サイト ↗`),
				h("div", { class: "small muted", style: "margin-top:4px" }, domain)),

			section("障害福祉の相談・手続き",
				h("p", {}, `身体障害者手帳、補聴器などの支給、福祉サービスの申し込みは、お住まいの市区町村の障害福祉の窓口が受付です。${p.name}は、市区町村の窓口の支援や、県全体の制度（手当・施設・人材の養成など）を担当しています。`),
				h("div", { class: "chip-links" }, topicLink("福祉サービス", "#/gov/Welfare"), topicLink("各種手続き", "#/gov/Procedures"), topicLink("障害者手帳", "#/gov/DisabilityCertificate"))),

			section("手話通訳者・要約筆記者の派遣",
				h("p", {}, `病院や役所、学校の面談などに手話通訳者や要約筆記者を頼むときは、お住まいの市区町村に申し込みます。市区町村をまたぐ場合や、専門的な場面では、${p.name}が派遣を行うこともあります。多くの場合、利用は無料です。`),
				h("div", { class: "chip-links" }, topicLink("派遣のしくみ", "#/gov/InterpreterDispatch"))),

			section("聴覚障害者情報提供施設",
				h("p", {}, `都道府県ごとに、字幕・手話付きビデオの貸し出し、手話通訳者の養成、相談などを行う「聴覚障害者情報提供施設」があります（名前は地域によって違います）。${p.name}の施設は、${p.name}の公式サイトや、地域のろう者協会・難聴者協会で確認できます。`)),

			section("補聴器・手当・年金",
				h("p", {}, `補聴器や日常生活用具の支給、障害年金や手当には、全国共通の制度と、${p.name}や市区町村が独自に行う上乗せの制度があります。`),
				h("div", { class: "chip-links" }, topicLink("補聴器・日常生活用具", "#/gov/AssistiveDevices"), topicLink("障害年金・手当", "#/gov/DisabilityPension"))),

			section(`${p.name}の病院・学校・イベント（このサイトに登録されているもの）`,
				here.length
					? h("ul", { class: "pref-here" }, here.map(([kind, name, sub, id]) => h("li", {},
						h("span", { class: "kind-tag" }, kind), " ", h("a", { href: `#/map?select=${encodeURIComponent(id)}` }, name), h("span", { class: "small muted" }, `　${sub}`))))
					: h("p", { class: "muted" }, "まだ登録されていません。"),
				h("a", { class: "btn outline", href: "#/map" }, "地図で探す")),

			h("nav", { class: "pref-nav", "aria-label": "ほかの都道府県" },
				h("a", { class: "btn outline", href: `#/gov/pref/${prev.slug}` }, `← ${prev.name}`),
				prefectureSelect(p.slug, "pref-select-page"),
				h("a", { class: "btn outline", href: `#/gov/pref/${next.slug}` }, `${next.name} →`)),
			h("details", { class: "card pref-map-more" },
				h("summary", {}, "地図から都道府県を選ぶ"),
				prefectureMap(p.slug))));
}
