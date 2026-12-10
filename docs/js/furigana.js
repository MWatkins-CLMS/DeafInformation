// ふりがな: readings over the kanji on the page — tabs, buttons, lists, and text from the server
// (questions, news, events). Turned on and off, and sized, from the 表示設定 panel in the header.
//
// Readings come from kuromoji (vendor/kuromoji, a Japanese dictionary that runs in the browser). Its
// dictionary is large (about 17 MB), so it is downloaded only once someone turns ふりがな on; the browser
// keeps it after that. Every text with kanji is wrapped in <span class="fg">, holding <ruby> elements;
// turning ふりがな off puts the original text back. A MutationObserver annotates whatever the pages add later.

import { KANJI_GRADE } from "./kanji-grades.js";

const KANJI = /[㐀-䶿一-鿿豈-﫿々〆ヶ]/;
/** Where no readings go: form fields (they can't hold ruby), the map, icons, and anything marked data-no-furigana. */
const SKIP = "script, style, textarea, input, select, option, ruby, svg, code, .fg, .leaflet-container, [data-no-furigana]";
const original = new WeakMap(); // span.fg -> its original text
const cache = new Map(); // text -> [[base, reading or null], ...]

/** The four reading sizes (the 大きさ slider's stops), as a share of the text size. */
export const SIZES = [
	{ key: "s", label: "小さい", pct: 40 },
	{ key: "m", label: "ふつう", pct: 50 },
	{ key: "l", label: "大きい", pct: 62 },
	{ key: "xl", label: "とても大きい", pct: 75 },
];
const sizeIndex = (key) => SIZES.findIndex((s) => s.key === key);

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

/** Turns ふりがな on or off. Resolves when done; rejects if the dictionary could not be loaded. */
export async function setFurigana(on) {
	localStorage.setItem("furigana", on ? "on" : "off");
	if (!on) { stop(); return; }
	await loadTokenizer();
	if (furiganaPrefs.on) start(); // still wanted after the wait
}

/** On page load: applies the saved settings. */
export function initFurigana() {
	document.documentElement.style.setProperty("--rt-size", `${SIZES[furiganaPrefs.size].pct / 100}em`);
	if (furiganaPrefs.on) setFurigana(true).catch(() => {});
}

// ---- dictionary ----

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

/** [[base, reading or null], ...] for a text, or null if nothing in it gets a reading. */
function readingsOf(text) {
	if (cache.has(text)) return cache.get(text);
	let pieces = [];
	for (const t of tokenizer.tokenize(text)) {
		const s = t.surface_form;
		const known = t.reading && t.reading !== "*";
		if (!KANJI.test(s) || !known) { pieces.push([s, null]); continue; }
		const reading = toHiragana(t.reading);
		pieces.push(...alignWord(s, reading));
	}
	if (!pieces.some(([, r]) => r)) pieces = null;
	if (cache.size > 5000) cache.clear();
	cache.set(text, pieces);
	return pieces;
}

// ---- the page ----

function annotateTextNode(node) {
	const all = readingsOf(node.data);
	if (!all) return;
	// Leave out the readings the reader doesn't need at their level
	const level = furiganaPrefs.level;
	const pieces = all.map(([base, reading]) => [base, reading && !readable(base, level) ? reading : null]);
	if (!pieces.some(([, r]) => r)) return;
	const span = document.createElement("span");
	span.className = "fg";
	for (const [base, reading] of pieces) {
		if (!reading) { span.append(base); continue; }
		const ruby = document.createElement("ruby");
		const rt = document.createElement("rt");
		rt.textContent = reading;
		rt.setAttribute("aria-hidden", "true"); // screen readers read the word once, not word + reading
		ruby.append(base, rt);
		span.append(ruby);
	}
	original.set(span, node.data);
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
