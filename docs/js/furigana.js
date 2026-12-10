// ふりがな: readings over the kanji on the page — tabs, buttons, lists, and text from the server
// (questions, news, events). Turned on and off, and sized, from the 表示設定 panel in the header.
//
// Two sources of readings:
//  1. The word list (js/readings.js, about 20 KB), built from all of the site's own text when the site is
//     published (docs/tools/build-readings.mjs). It covers everything the site itself says, so turning
//     ふりがな on is instant and light.
//  2. kuromoji (vendor/kuromoji), a full Japanese dictionary that runs in the browser (about 17 MB). It is
//     downloaded only when a page shows kanji the word list doesn't cover — text from the server — and those
//     texts are then redone with it. The browser keeps it after the first time.
// Every text with kanji is wrapped in <span class="fg">, holding <ruby> elements; turning ふりがな off puts the
// original text back. A MutationObserver annotates whatever the pages add later.

import { KANJI_GRADE } from "./kanji-grades.js";

const KANJI = /[㐀-䶿一-鿿豈-﫿々〆ヶ]/;
/** Where no readings go: form fields (they can't hold ruby), the map, icons, and anything marked data-no-furigana. */
const SKIP = "script, style, textarea, input, select, option, ruby, svg, code, .fg, .leaflet-container, [data-no-furigana]";
const original = new WeakMap(); // span.fg -> its original text
const listCache = new Map(); // text -> { pieces, missing }
const fullCache = new Map(); // text -> pieces (kuromoji)

/** The four reading sizes (the 大きさ slider's stops), as a share of the text size. */
export const SIZES = [
	{ key: "s", label: "小さい", pct: 40 },
	{ key: "m", label: "ふつう", pct: 50 },
	{ key: "l", label: "大きい", pct: 62 },
	{ key: "xl", label: "とても大きい", pct: 75 },
];
const sizeIndex = (key) => SIZES.findIndex((s) => s.key === key);

let words = null; // the word list: { byFirst, counters } (see loadWordList)
let tokenizer = null;
let loading = null;
let observer = null;

/**
 * Reading levels (読める漢字のレベル): 0 = every kanji gets furigana; 1-6 = kanji learned up to 小学1-6年 get none;
 * 7 = all 常用漢字 get none (中学・高校以上), so only rarer kanji keep their furigana.
 */
export const LEVELS = [
	{ label: "すべて", note: "すべての漢字にふりがなをつけます。" },
	...[1, 2, 3, 4, 5, 6].map((g) => ({ label: `小学${g}年`, note: `小学${g}年までに習う漢字には、ふりがなをつけません。` })),
	{ label: "中学・高校以上", note: "常用漢字には、ふりがなをつけません（むずかしい漢字だけにつけます）。" },
];

export const furiganaPrefs = {
	get on() { return localStorage.getItem("furigana") === "on"; },
	/** The size's position on the slider (0-3). A percentage saved by the short-lived % slider goes to the nearest size. */
	get size() {
		const v = localStorage.getItem("furigana-size") ?? "m";
		if (sizeIndex(v) >= 0) return sizeIndex(v);
		const pct = Number(v);
		if (!pct) return 1;
		return SIZES.reduce((best, s, i) => (Math.abs(s.pct - pct) < Math.abs(SIZES[best].pct - pct) ? i : best), 1);
	},
	get level() { return Math.min(LEVELS.length - 1, Math.max(0, Number(localStorage.getItem("furigana-level")) || 0)); },
};

/** Sets the reading level; the page's furigana is redone straight away. */
export function setFuriganaLevel(level) {
	localStorage.setItem("furigana-level", String(level));
	if (observer) { stop(); start(); }
}

/** True if someone at the chosen level can read every kanji in text (々 and the like count as read). */
function readable(text, level) {
	if (!level) return false;
	for (const ch of text) {
		if (!KANJI.test(ch) || "々〆ヶ".includes(ch)) continue;
		const grade = KANJI_GRADE.get(ch);
		if (!grade || grade > level) return false;
	}
	return true;
}

/** Sets the reading size (applies straight away, also while ふりがな is off). */
export function setFuriganaSize(index) {
	localStorage.setItem("furigana-size", SIZES[index].key);
	document.documentElement.style.setProperty("--rt-size", `${SIZES[index].pct / 100}em`);
}

/** Turns ふりがな on or off. Resolves when done; rejects if no readings could be loaded at all. */
export async function setFurigana(on) {
	localStorage.setItem("furigana", on ? "on" : "off");
	if (!on) { stop(); return; }
	try {
		await loadWordList();
	} catch {
		await loadTokenizer(); // the word list didn't load: use the full dictionary for everything
	}
	if (furiganaPrefs.on) start(); // still wanted after the wait
}

/** On page load: applies the saved settings. */
export function initFurigana() {
	document.documentElement.style.setProperty("--rt-size", `${SIZES[furiganaPrefs.size].pct / 100}em`);
	if (furiganaPrefs.on) setFurigana(true).catch(() => {});
}

// ---- the word list (js/readings.js) ----

async function loadWordList() {
	if (words) return;
	const { READINGS } = await import("./readings.js");
	const byFirst = new Map(), counters = new Map();
	for (const line of READINGS.split("\n")) {
		const [surface, reading] = line.split("\t");
		const counter = surface.startsWith("#"); // a kanji read as a counter after a number: #月 → がつ
		const word = (counter ? surface.slice(1) : surface).replace(/\|/g, "");
		const map = counter ? counters : byFirst;
		const list = map.get(word[0]) ?? [];
		// [word, reading, the words inside a compound as [surface, reading] pairs (each gets its own reading)]
		const parts = surface.includes("|") ? surface.replace(/^#/, "").split("|").map((s, i) => [s, reading.split("|")[i]]) : null;
		list.push([word, reading, parts]);
		map.set(word[0], list);
	}
	for (const map of [byFirst, counters]) for (const list of map.values()) list.sort((a, b) => b[0].length - a[0].length);
	words = { byFirst, counters };
}

/**
 * Readings from the word list: { pieces, missing } (missing: some kanji weren't found).
 * Splits the text into listed words so that as few kanji as possible are left over (各地域 → 各 + 地域, not
 * 各地 + 域), then into as few words as possible, kana between words not counting (その場所 → そ, の, 場所,
 * not その場 + 所), then with as little left outside words as possible (行ったり as one listed word).
 */
function listReadings(text) {
	if (listCache.has(text)) return listCache.get(text);
	const n = text.length;
	// best[i]: the best way to read text from i to the end — { missing, count, plain, word }
	const best = new Array(n + 1);
	best[n] = { missing: 0, count: 0, plain: 0 };
	const better = (a, b) => a.missing !== b.missing ? a.missing < b.missing : a.count !== b.count ? a.count < b.count : a.plain < b.plain;
	for (let i = n - 1; i >= 0; i--) {
		const afterNumber = i > 0 && /[0-9０-９]/.test(text[i - 1]);
		const ch = text[i], next = best[i + 1];
		let choice = { missing: next.missing + (KANJI.test(ch) ? 1 : 0), count: next.count, plain: next.plain + 1, word: null };
		const candidates = [...(afterNumber ? words.counters.get(ch) ?? [] : []), ...(words.byFirst.get(ch) ?? [])];
		for (const entry of candidates) {
			if (!text.startsWith(entry[0], i)) continue;
			const rest = best[i + entry[0].length];
			const option = { missing: rest.missing, count: rest.count + 1, plain: rest.plain, word: entry };
			if (better(option, choice)) choice = option;
		}
		best[i] = choice;
	}
	const pieces = [];
	let plain = "";
	for (let i = 0; i < n;) {
		const word = best[i].word;
		if (!word) { plain += text[i++]; continue; }
		if (plain) { pieces.push([plain, null]); plain = ""; }
		const [w, reading, parts] = word;
		if (parts) for (const [s, r] of parts) pieces.push(...alignWord(s, r));
		else pieces.push(...(reading ? alignWord(w, reading) : [[w, null]]));
		i += w.length;
	}
	if (plain) pieces.push([plain, null]);
	const result = { pieces, missing: best[0].missing > 0 };
	if (listCache.size > 5000) listCache.clear();
	listCache.set(text, result);
	return result;
}

// ---- the full dictionary (kuromoji), only for text the word list doesn't cover ----

function loadTokenizer() {
	if (tokenizer) return Promise.resolve(tokenizer);
	loading ??= new Promise((resolve, reject) => {
		const script = document.createElement("script");
		script.src = "vendor/kuromoji/kuromoji.js";
		script.onerror = () => reject(new Error("script"));
		script.onload = () => window.kuromoji.builder({ dicPath: "vendor/kuromoji/dict/" }).build((err, t) => {
			if (err) reject(err);
			else resolve((tokenizer = t));
		});
		document.head.append(script);
	}).catch((e) => { loading = null; throw e; });
	return loading;
}

/** [[base, reading or null], ...] for a text, from kuromoji. */
function fullReadings(text) {
	if (fullCache.has(text)) return fullCache.get(text);
	const pieces = [];
	for (const t of tokenizer.tokenize(text)) {
		const s = t.surface_form;
		const known = t.reading && t.reading !== "*";
		if (!KANJI.test(s) || !known) pieces.push([s, null]);
		else pieces.push(...alignWord(s, toHiragana(t.reading)));
	}
	if (fullCache.size > 5000) fullCache.clear();
	fullCache.set(text, pieces);
	return pieces;
}

/** Some text on the page needs the full dictionary: load it, then redo those texts. */
let upgrading = false;
function needFullDictionary(text) {
	if (localStorage.getItem("furigana-debug")) console.info("ふりがな: full dictionary needed for", JSON.stringify(text));
	if (upgrading) return;
	upgrading = true;
	loadTokenizer().then(() => {
		if (!observer) return;
		for (const span of document.querySelectorAll("span.fg[data-partial]")) {
			const text = document.createTextNode(original.get(span) ?? span.textContent);
			span.replaceWith(text);
			annotateTextNode(text);
		}
		observer.takeRecords(); // our own changes
	}).catch(() => { /* offline: those texts keep the readings the word list had */ }).finally(() => { upgrading = false; });
}

const toHiragana = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Splits a word into pieces with their readings, so the kana in it (okurigana) get none:
 * 申し込み / もうしこみ → 申:もう, し, 込:こ, み. Falls back to the whole word if the reading can't be lined up.
 */
function alignWord(surface, reading) {
	const parts = surface.split(/([㐀-䶿一-鿿豈-﫿々〆ヶ]+)/).filter(Boolean);
	const re = new RegExp("^" + parts.map((p) => (KANJI.test(p) ? "(.+?)" : escapeRe(toHiragana(p)))).join("") + "$");
	const m = re.exec(reading);
	if (!m) return [[surface, reading]];
	let g = 1;
	return parts.map((p) => (KANJI.test(p) ? [p, m[g++]] : [p, null]));
}

// ---- the page ----

function annotateTextNode(node) {
	const text = node.data;
	let all, partial = false;
	if (!words) all = fullReadings(text); // only if the word list failed to load
	else {
		const r = listReadings(text);
		if (r.missing && tokenizer) all = fullReadings(text);
		else {
			all = r.pieces;
			if (r.missing) { partial = true; needFullDictionary(text); }
		}
	}
	// Leave out the readings the reader doesn't need at their level
	const level = furiganaPrefs.level;
	const pieces = all.map(([base, reading]) => [base, reading && !readable(base, level) ? reading : null]);
	if (!pieces.some(([, r]) => r) && !partial) return;
	const span = document.createElement("span");
	span.className = "fg";
	if (partial) span.dataset.partial = ""; // redone when the full dictionary is ready
	for (const [base, reading] of pieces) {
		if (!reading) { span.append(base); continue; }
		const ruby = document.createElement("ruby");
		const rt = document.createElement("rt");
		rt.textContent = reading;
		rt.setAttribute("aria-hidden", "true"); // screen readers read the word once, not word + reading
		ruby.append(base, rt);
		span.append(ruby);
	}
	original.set(span, text);
	node.replaceWith(span);
}

function annotate(root) {
	if (root.nodeType === Node.TEXT_NODE) {
		if (KANJI.test(root.data) && root.parentElement && !root.parentElement.closest(SKIP)) annotateTextNode(root);
		return;
	}
	if (root.nodeType !== Node.ELEMENT_NODE || root.closest(SKIP)) return;
	const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
		acceptNode: (n) => (KANJI.test(n.data) && !n.parentElement.closest(SKIP) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
	});
	const nodes = [];
	while (walker.nextNode()) nodes.push(walker.currentNode);
	nodes.forEach(annotateTextNode);
}

let pending = new Set();
let scheduled = false;
function queue(node) {
	pending.add(node);
	if (scheduled) return;
	scheduled = true;
	requestAnimationFrame(() => {
		scheduled = false;
		const nodes = pending;
		pending = new Set();
		for (const n of nodes) if (n.isConnected) annotate(n);
		observer?.takeRecords(); // our own changes
	});
}

function start() {
	if (observer) return;
	observer = new MutationObserver((records) => {
		for (const r of records) {
			if (r.type === "characterData") queue(r.target);
			else r.addedNodes.forEach(queue);
		}
	});
	annotate(document.body);
	observer.observe(document.body, { childList: true, subtree: true, characterData: true });
}

function stop() {
	observer?.disconnect();
	observer = null;
	pending.clear();
	for (const span of document.querySelectorAll("span.fg")) span.replaceWith(original.get(span) ?? span.textContent);
	document.body.normalize();
}
