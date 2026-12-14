// Small line icons for the tabs. Drawn with the text colour (currentColor), so they follow light/dark mode.
// Each icon is a list of SVG shapes on a 24×24 grid: [tag, attributes].

const ICONS = {
	// 仕事: briefcase
	work: [
		["rect", { x: 2, y: 7, width: 20, height: 14, rx: 2 }],
		["path", { d: "M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" }],
		["path", { d: "M2 13h20" }],
	],
	// 行政: government building with columns
	government: [
		["path", { d: "M3 10 12 4l9 6z" }],
		["path", { d: "M6 10v8M10 10v8M14 10v8M18 10v8" }],
		["path", { d: "M3 21h18" }],
	],
	// 福祉: heart held in a hand
	welfare: [
		["path", { d: "M12 13s-4-2.4-4-5.3A2.2 2.2 0 0 1 12 6.4a2.2 2.2 0 0 1 4 1.3c0 2.9-4 5.3-4 5.3z" }],
		["path", { d: "M2 15h3l3 2h5a1.5 1.5 0 0 1 0 3H8" }],
		["path", { d: "M13 18.5 18.5 16a1.6 1.6 0 0 1 1.6 2.6L14 22H5l-3-2" }],
	],
	// 子育て: parent and child
	family: [
		["circle", { cx: 8, cy: 6, r: 3 }],
		["path", { d: "M3 21v-4a5 5 0 0 1 10 0v4" }],
		["circle", { cx: 17.5, cy: 11, r: 2 }],
		["path", { d: "M14.5 21v-2.5a3 3 0 0 1 6 0V21" }],
	],
	// 学校: graduation cap
	school: [
		["path", { d: "M2 9l10-5 10 5-10 5z" }],
		["path", { d: "M6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5" }],
		["path", { d: "M22 9v6" }],
	],
	// イベント: calendar
	event: [
		["rect", { x: 3, y: 5, width: 18, height: 16, rx: 2 }],
		["path", { d: "M3 10h18M8 3v4M16 3v4" }],
		["path", { d: "M8 14h2M14 14h2M8 17.5h2" }],
	],
	// 医療: medical cross
	medical: [
		["rect", { x: 3, y: 3, width: 18, height: 18, rx: 4 }],
		["path", { d: "M12 7.5v9M7.5 12h9" }],
	],
	// ニュース: newspaper
	news: [
		["rect", { x: 3, y: 4, width: 18, height: 16, rx: 2 }],
		["path", { d: "M7 8h10M7 12h10M7 16h6" }],
	],
	// 困っている: speech bubble with a question mark
	help: [
		["path", { d: "M21 11.5a8.5 8.5 0 0 1-12.4 7.6L3 20.5l1.4-5A8.5 8.5 0 1 1 21 11.5z" }],
		["path", { d: "M9.8 9.2a2.3 2.3 0 1 1 3.2 2.1c-.6.3-1 .8-1 1.5v.4" }],
		["circle", { cx: 12, cy: 16.3, r: 0.4, fill: "currentColor" }],
	],
	// 学び: open book
	book: [
		["path", { d: "M12 6.5C10.5 5 8 4.5 3 4.5v14c5 0 7.5.5 9 2 1.5-1.5 4-2 9-2v-14c-5 0-7.5.5-9 2z" }],
		["path", { d: "M12 6.5v14" }],
	],
	// "go" arrow in a circle (top page buttons)
	arrowCircle: [
		["circle", { cx: 12, cy: 12, r: 9.5 }],
		["path", { d: "M8 12h8M12.5 8.5 16 12l-3.5 3.5" }],
	],
	// コミュニティ: three people
	community: [
		["circle", { cx: 12, cy: 7, r: 3 }],
		["path", { d: "M6.5 20v-1.5a5.5 5.5 0 0 1 11 0V20" }],
		["circle", { cx: 5, cy: 9.5, r: 2.2 }],
		["path", { d: "M1.5 19v-1a3.5 3.5 0 0 1 4-3.5" }],
		["circle", { cx: 19, cy: 9.5, r: 2.2 }],
		["path", { d: "M22.5 19v-1a3.5 3.5 0 0 0-4-3.5" }],
	],
	// 決められない場合: compass
	compass: [
		["circle", { cx: 12, cy: 12, r: 9.5 }],
		["path", { d: "m15.5 8.5-2 5-5 2 2-5z" }],
	],
	// サービス紹介: "i" in a circle
	info: [
		["circle", { cx: 12, cy: 12, r: 9.5 }],
		["path", { d: "M12 11v6" }],
		["circle", { cx: 12, cy: 7.6, r: 0.5, fill: "currentColor" }],
	],
	// 口コミ: star
	star: [
		["path", { d: "m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z" }],
	],
	// きこえ: ear
	ear: [
		["path", { d: "M6.5 9a5.5 5.5 0 0 1 11 0c0 3.3-3 4.3-3 7.5a3 3 0 0 1-6 0" }],
		["path", { d: "M9.5 9.5a2.5 2.5 0 0 1 5 0c0 1.5-1.5 2-1.5 3" }],
	],
	// コミュニケーション: two speech bubbles
	chat: [
		["path", { d: "M14 4H4a1.5 1.5 0 0 0-1.5 1.5v7A1.5 1.5 0 0 0 4 14h1.5v3l3.5-3h5a1.5 1.5 0 0 0 1.5-1.5v-7A1.5 1.5 0 0 0 14 4z" }],
		["path", { d: "M18 8.5h1.5A1.5 1.5 0 0 1 21 10v6.5a1.5 1.5 0 0 1-1.5 1.5H18v2.5L15 18h-3.5" }],
	],
	// 障害者手帳: ID card
	card: [
		["rect", { x: 2.5, y: 5, width: 19, height: 14, rx: 2 }],
		["circle", { cx: 8.5, cy: 11, r: 2.2 }],
		["path", { d: "M5.5 16.5a3 3 0 0 1 6 0M14 10h4.5M14 13.5h4.5" }],
	],
	// 手続き: document
	document: [
		["path", { d: "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" }],
		["path", { d: "M14 3v5h5M9 13h6M9 16.5h6" }],
	],
	// 年金・手当: yen sign in a circle
	yen: [
		["circle", { cx: 12, cy: 12, r: 9.5 }],
		["path", { d: "m8.5 7 3.5 5 3.5-5M12 12v5.5M9 12.5h6M9 15h6" }],
	],
	// 検索: magnifying glass
	search: [
		["circle", { cx: 10.5, cy: 10.5, r: 6.5 }],
		["path", { d: "m20 20-4.8-4.8" }],
	],
	// 手話 (sign-language spaces): an open hand
	sign: [
		["path", { d: "M8 13V5.5a1.5 1.5 0 0 1 3 0V11" }],
		["path", { d: "M11 10.5V4a1.5 1.5 0 0 1 3 0v6.5" }],
		["path", { d: "M14 10.5V5.5a1.5 1.5 0 0 1 3 0V13" }],
		["path", { d: "M17 11.5a1.5 1.5 0 0 1 3 0V15a7 7 0 0 1-7 7h-1a7 7 0 0 1-6-3.4L3.3 14a1.6 1.6 0 0 1 2.6-1.8L8 15" }],
	],
	// 引っ越した: a house
	home: [
		["path", { d: "M3 11 12 4l9 7" }],
		["path", { d: "M5 10v10h14V10" }],
		["path", { d: "M10 20v-6h4v6" }],
	],
	// 地図: folded map with a pin
	map: [
		["path", { d: "M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z" }],
		["path", { d: "M9 4v14M15 6v14" }],
	],
	// 痛み: a lightning bolt (sharp pain)
	pain: [
		["path", { d: "M13 2 6 13h5l-1 9 7-11h-5l1-9z" }],
	],
	// 薬の飲み方: a clock
	clock: [
		["circle", { cx: 12, cy: 12, r: 9 }],
		["path", { d: "M12 7v5l3 2" }],
	],
	// 薬の種類: a capsule
	pill: [
		["rect", { x: 2.5, y: 8, width: 19, height: 8, rx: 4, transform: "rotate(-40 12 12)" }],
		["path", { d: "m9.5 9.5 5 5" }],
	],
	// 注意すること: a warning triangle
	warning: [
		["path", { d: "M12 3 2 20h20L12 3z" }],
		["path", { d: "M12 10v4" }],
		["circle", { cx: 12, cy: 17, r: 0.6, fill: "currentColor" }],
	],
	// 伝えたいこと: a speech card with lines
	say: [
		["path", { d: "M4 4h16v12H9l-5 4V4z" }],
		["path", { d: "M8 8h8M8 12h5" }],
	],
	// 表示の設定: sliders
	settings: [
		["path", { d: "M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" }],
		["circle", { cx: 15, cy: 6, r: 2 }],
		["circle", { cx: 9, cy: 12, r: 2 }],
		["circle", { cx: 17, cy: 18, r: 2 }],
	],
};

const NS = "http://www.w3.org/2000/svg";

/** An <svg> icon (decorative: hidden from screen readers, the tab's text says what it is). */
export function icon(name) {
	const svg = document.createElementNS(NS, "svg");
	for (const [k, v] of Object.entries({
		viewBox: "0 0 24 24", width: 22, height: 22, fill: "none", stroke: "currentColor",
		"stroke-width": 1.8, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true", class: "icon",
	})) svg.setAttribute(k, v);
	for (const [tag, attrs] of ICONS[name] ?? []) {
		const el = document.createElementNS(NS, tag);
		for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
		svg.append(el);
	}
	return svg;
}
