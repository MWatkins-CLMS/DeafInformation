// Simple pictures for the 医療 words (views/medical.js): one per word, drawn on a 64×64 grid from a few
// shared parts. Classes set the colours (css: "医療 pictures"): l = line only, s = soft fill, a = accent
// (green), h = hot (red, for pain and warnings). Decorative: the word and its explanation say what it is.

const NS = "http://www.w3.org/2000/svg";

// ---- parts ----
const L = (d) => ["path", { d, class: "l" }];
const P = (d, c = "s") => ["path", { d, class: c }];
const C = (cx, cy, r, c = "s") => ["circle", { cx, cy, r, class: c }];
const R = (x, y, w, h, rx = 3, c = "s") => ["rect", { x, y, width: w, height: h, rx, class: c }];
const T = (x, y, text, size = 12, c = "t") => ["text", { x, y, "font-size": size, class: c, "text-anchor": "middle" }, text];

/** A face: mood = "pain" | "calm" | "sleep" | "worried". */
const face = (cx = 26, cy = 36, r = 16, mood = "pain") => [
	C(cx, cy, r),
	...(mood === "sleep"
		? [L(`M${cx - 9} ${cy - 2}h5M${cx + 4} ${cy - 2}h5`)]
		: mood === "pain"
			? [L(`M${cx - 9} ${cy - 5}l5 3M${cx + 9} ${cy - 5}l-5 3`)]
			: [C(cx - 6, cy - 3, 1.6, "d"), C(cx + 6, cy - 3, 1.6, "d")]),
	mood === "calm" ? L(`M${cx - 6} ${cy + 6}q6 4 12 0`) : L(`M${cx - 6} ${cy + 8}q6 -4 12 0`),
];
const pill = (x, y, r = 6, c = "a") => [C(x, y, r, c), L(`M${x - r * 0.7} ${y}h${r * 1.4}`)];
/** A capsule: one rounded body, its left half in the accent colour. */
const capsule = (x, y, len = 26, w = 11, angle = -35) => {
	const r = w / 2, left = x - len / 2;
	return [["g", { transform: `rotate(${angle} ${x} ${y})` },
		R(left, y - r, len, w, r, "s"),
		P(`M${left + r} ${y - r}H${x}V${y + r}H${left + r}a${r} ${r} 0 0 1 0-${w}z`, "a")]];
};
const bowl = (x, y) => [P(`M${x - 11} ${y}h22a11 11 0 0 1-22 0z`), L(`M${x - 6} ${y - 4}q2-4 0-7M${x + 2} ${y - 4}q2-4 0-7`)];
const arrow = (x1, x2, y) => [L(`M${x1} ${y}H${x2}m-4-4 4 4-4 4`)];
const glass = (x, y, h = 26) => [P(`M${x - 8} ${y}h16l-2 ${h}h-12z`), P(`M${x - 7} ${y + 8}h14l-1.4 ${h - 8}h-11.2z`, "a")];
const drop = (x, y, s = 1, c = "a") => [P(`M${x} ${y}c${4 * s} ${6 * s} ${6 * s} ${9 * s} ${6 * s} ${12 * s}a${6 * s} ${6 * s} 0 0 1-${12 * s} 0c0-${3 * s} ${2 * s}-${6 * s} ${6 * s}-${12 * s}z`, c)];
const cross = (x, y, s = 9) => [["path", { d: `M${x - s} ${y - s}l${s * 2} ${s * 2}M${x + s} ${y - s}l-${s * 2} ${s * 2}`, class: "x" }]];
const warn = (x, y, s = 1) => [P(`M${x} ${y - 11 * s}l${10 * s} ${18 * s}h-${20 * s}z`, "h"), L(`M${x} ${y - 4 * s}v${5 * s}`), C(x, y + 4 * s, 0.9 * s, "d")];
const doc = (x, y, w = 30, h = 38) => [R(x, y, w, h, 3), L(`M${x + 6} ${y + 9}h${w - 12}M${x + 6} ${y + 16}h${w - 12}M${x + 6} ${y + 23}h${w - 18}`)];
const skin = (x = 10, y = 22, w = 44, h = 26) => [R(x, y, w, h, 10)];
const clock = (x, y, r = 12) => [C(x, y, r), L(`M${x} ${y - 7}v7l5 3`)];
const zz = (x, y) => [T(x, y, "Z", 13), T(x + 9, y - 8, "z", 10)];

// ---- one picture per word (keyed by the word as written in medical-words.js) ----
const PICTURES = {
	// 痛み
	"ズキズキ": [...face(), L("M45 22a8 8 0 0 1 0 12M50 18a14 14 0 0 1 0 20M55 14a20 20 0 0 1 0 28")],
	"ガンガン": [...face(26, 40), P("M20 6l4 8-6 2 8 10", "h"), P("M38 4l-2 9 6 1-6 11", "h"), L("M47 20l8-4M48 28h9")],
	"チクチク": [...skin(), P("M18 22l2-9 2 9M30 22l2-12 2 12M42 22l2-9 2 9", "h"), L("M18 34h8M34 38h10")],
	"ヒリヒリ": [...skin(8, 30, 48, 22), P("M32 6c8 8 10 14 6 22-2-5-6-6-6-6s0 6-6 8c-4-8 0-16 6-24z", "h")],
	"キリキリ": [P("M22 14c14-4 26 4 24 18s-14 20-26 16c-8-3-10-12-4-16 6-3 8 2 14 0", "s"), P("M34 26a6 6 0 1 0 0.1 0M30 22l4 4-4 4", "x")],
	"シクシク": [C(30, 38, 18), L("M22 38c3-3 5 3 8 0s5 3 8 0"), ...drop(48, 6, 0.7, "s")],
	"ジンジン": [P("M24 54V30a4 4 0 0 1 8 0v-6a4 4 0 0 1 8 0v4a4 4 0 0 1 8 0v18c0 8-6 12-12 12h-8c-4 0-6-2-6-4"), L("M10 28l6 3-6 3 6 3M56 20l-5 3 5 3-5 3")],
	"鈍痛": [...face(32, 44, 14, "worried"), P("M22 6h20l4 14H18z", "s"), T(32, 17, "重", 9)],
	"激痛": [...face(24, 40, 15), P("M48 6l3 9 9-2-6 8 7 6-9 1 1 9-6-6-6 6 1-9-9-1 7-6-6-8 9 2z", "h")],
	"圧痛": [...skin(8, 36, 48, 18), P("M28 4h8v22l4 4H24l4-4z"), P("M32 34l2-5 2 5", "h")],
	"痛みの強さ（0〜10）": [R(6, 26, 52, 12, 6), ["rect", { x: 6, y: 26, width: 36, height: 12, rx: 6, class: "h" }], T(8, 54, "0", 10), T(56, 54, "10", 10), P("M40 20l2 4 2-4", "x")],
	"いつから": [R(10, 12, 44, 42, 4), P("M10 22h44", "l"), L("M20 8v8M44 8v8"), C(22, 34, 3, "a"), C(32, 34, 3, "s"), C(42, 34, 3, "s"), C(22, 45, 3, "s")],

	// 薬の飲み方
	"食前": [...pill(12, 34), ...arrow(20, 34, 34), ...bowl(48, 34)],
	"食後": [...bowl(14, 34), ...arrow(28, 42, 34), ...pill(52, 34)],
	"食間": [...bowl(11, 30), ...pill(32, 30, 5), ...bowl(53, 30), L("M20 48h24"), T(32, 58, "2時間", 8)],
	"就寝前": [P("M8 44h48v10H8zM8 44V34h16v10"), P("M40 10a10 10 0 1 0 12 12 8 8 0 0 1-12-12z", "a"), ...pill(30, 24, 5)],
	"起床時": [P("M10 44a22 22 0 0 1 44 0z", "a"), L("M4 44h56M32 8v8M12 16l5 5M52 16l-5 5"), ...pill(32, 56, 4)],
	"頓服": [R(28, 6, 8, 34, 4), C(32, 46, 9, "h"), L("M32 14v26"), ...pill(52, 18, 6)],
	"1日3回 毎食後": [...bowl(12, 30), ...bowl(32, 30), ...bowl(52, 30), ...pill(12, 50, 4), ...pill(32, 50, 4), ...pill(52, 50, 4)],
	"用法・用量": [P("M14 12h36l-3 44H17z"), L("M20 24h24M21 32h22M22 40h16"), R(24, 4, 16, 10, 2, "a")],
	"服用": [...glass(20, 18, 32), ...pill(46, 24, 7), L("M40 34q4 8 0 14")],
	"飲み忘れたとき": [...clock(28, 34, 18), T(50, 26, "?", 22, "ta")],
	"水またはぬるま湯で": [...glass(32, 14, 40), ...drop(32, 2, 0.6, "s")],

	// 薬の種類
	"錠剤": [C(22, 30, 13, "a"), L("M13 30h18"), C(44, 40, 11, "s"), L("M36 40h16")],
	"カプセル": [...capsule(32, 32, 44, 18)],
	"散剤・粉薬": [P("M14 10h36v44H14z"), L("M14 18h36"), C(26, 32, 1.4, "d"), C(34, 36, 1.4, "d"), C(30, 42, 1.4, "d"), C(38, 30, 1.4, "d"), C(24, 44, 1.4, "d")],
	"顆粒": [P("M14 10h36v44H14z"), L("M14 18h36"), C(24, 30, 3, "a"), C(34, 28, 3, "a"), C(30, 38, 3, "a"), C(40, 40, 3, "a"), C(22, 42, 3, "a")],
	"シロップ・液剤": [P("M20 22h16v32H20zM24 12h8v10h-8z"), P("M20 36h16v18H20z", "a"), P("M42 38h14l-2 16H44z"), L("M44 44h10")],
	"坐薬": [P("M22 52V24c0-10 10-16 10-16s10 6 10 16v28z", "a"), L("M22 44h20")],
	"軟膏・塗り薬": [P("M8 26h38l8 6-8 6H8z", "s"), P("M46 28h10v8H46z", "a"), L("M14 32h22")],
	"点眼薬・目薬": [P("M6 42c8-12 44-12 52 0-8 12-44 12-52 0z"), C(32, 42, 7, "a"), ...drop(32, 6, 0.9, "a")],
	"湿布・貼り薬": [R(10, 16, 44, 32, 4, "a"), R(18, 22, 28, 20, 2, "s")],
	"吸入薬": [P("M22 8h14v30H22z", "a"), P("M18 38h28v10a6 6 0 0 1-6 6H18z"), L("M46 44h10M48 38l8-4M48 50l8 4")],
	"舌下錠": [P("M10 26c8-6 36-6 44 0-6 20-38 20-44 0z"), P("M20 32c4 10 20 10 24 0-8-4-16-4-24 0z", "h"), ...pill(32, 30, 4)],
	"漢方薬": [P("M18 54c0-20 10-34 30-40-2 20-12 34-30 40z", "a"), L("M18 54 42 22"), P("M44 38h14v18H44z")],
	"ジェネリック医薬品": [...pill(14, 30, 9), T(32, 34, "=", 18), ...pill(50, 30, 9, "s"), T(50, 56, "¥", 12)],
	"処方箋": [...doc(14, 8, 36, 48), C(40, 46, 5, "h")],
	"市販薬": [P("M8 24 32 8l24 16"), R(12, 24, 40, 30, 2), R(22, 32, 20, 16, 2, "a"), L("M32 36v8M28 40h8")],

	// 注意すること
	"副作用": [...pill(20, 36, 12), ...warn(46, 24, 1.1)],
	"アレルギー": [...skin(8, 18, 48, 34), C(20, 28, 3, "h"), C(32, 34, 3, "h"), C(44, 26, 3, "h"), C(26, 42, 3, "h"), C(42, 42, 3, "h")],
	"飲み合わせ": [...pill(18, 30, 10), ...capsule(46, 30, 26, 12, 30), ...warn(32, 54, 0.7)],
	"併用": [...pill(16, 32, 10), T(32, 38, "+", 20), ...capsule(48, 32, 24, 11, -35)],
	"眠気": [...face(26, 38, 17, "sleep"), ...zz(46, 20)],
	"お酒（アルコール）": [P("M22 8h12v8l6 8v30H16V24l6-8z"), ...cross(32, 34, 16)],
	"グレープフルーツ": [P("M8 34a24 24 0 0 1 48 0z", "h"), P("M13 34a19 19 0 0 1 38 0z", "s"), L("M32 34V16M32 34 19 22M32 34l13-12")],
	"妊娠中・授乳中": [P("M24 22h16v32a4 4 0 0 1-4 4h-8a4 4 0 0 1-4-4z"), P("M26 14h12v8H26z", "a"), P("M29 6h6v8h-6z"), L("M24 34h6M24 42h6")],
	"持病": [P("M32 54S8 40 8 24a12 12 0 0 1 24-4 12 12 0 0 1 24 4c0 16-24 30-24 30z", "h"), L("M12 32h10l4-8 5 14 4-6h17")],
	"お薬手帳": [R(14, 8, 36, 48, 4, "a"), R(18, 8, 4, 48, 0, "s"), ...pill(36, 28, 7, "s")],
	"自己判断でやめない": [...pill(20, 32, 11), P("M38 18h18v18c0 8-6 12-12 12h-2c-4 0-6-4-6-6z", "s"), ...cross(47, 32, 6)],
	"保管": [R(12, 8, 40, 48, 3), L("M32 8v48"), P("M27 32v-4a5 5 0 0 1 10 0v4", "l"), R(24, 32, 16, 12, 2, "a"), C(32, 38, 1.4, "d")],
};

/** The picture for a word, or null if it has none. */
export function medicalPicture(word) {
	const shapes = PICTURES[word];
	if (!shapes) return null;
	const svg = document.createElementNS(NS, "svg");
	for (const [k, v] of Object.entries({ viewBox: "0 0 64 64", class: "med-pic", "aria-hidden": "true", focusable: "false" })) svg.setAttribute(k, v);
	const add = (parent, [tag, attrs, text]) => {
		const el = document.createElementNS(NS, tag);
		for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
		if (typeof text === "string") el.textContent = text;
		parent.append(el);
		return el;
	};
	for (const shape of shapes) {
		if (shape[0] === "g") {
			const g = add(svg, [shape[0], shape[1]]);
			for (const child of shape.slice(2)) add(g, child);
		} else add(svg, shape);
	}
	return svg;
}

export const PICTURE_WORDS = Object.keys(PICTURES);
