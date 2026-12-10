#!/usr/bin/env node
/**
 * Builds the ふりがな word list (js/readings.js) from all of the site's own text, so the website can show
 * readings without downloading the 17 MB kuromoji dictionary. The dictionary is then needed only for text
 * that isn't on the site when it is published (questions, news, events from the server).
 *
 * Runs as part of `node docs/tools/stamp-versions.mjs` (before every commit), or on its own:
 *   node docs/tools/build-readings.mjs
 * Needs kuromoji once:  cd docs/tools && npm install
 *
 * How: every run of Japanese text in js/ and index.html is split into words by kuromoji (with the same
 * dictionary files the website uses). Each word with kanji is stored with its most common reading. Where a
 * word is read differently in some places (方: かた / ほう), the word together with the word after it is also
 * stored, so the website's longest-match picks the right reading there. Words kuromoji can't read are stored
 * with no reading, so the website knows they need nothing more. A kanji right after a number (1月, 16日, 3件)
 * is stored separately, as "#月", because it is read as a counter there (がつ, にち, けん).
 * Corrections: READING_FIXES below.
 */
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const docs = join(dirname(fileURLToPath(import.meta.url)), "..");
const KANJI = /[㐀-䶿一-鿿豈-﫿々〆ヶ]/;
const toHiragana = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

/** Readings to use instead of kuromoji's (word → reading in hiragana). Longer entries win at the website. */
const READING_FIXES = {
	"今日": "きょう",
	"東三国": "ひがしみくに",
	"淀川区": "よどがわく",
	"申": "もう",
	"圧痛": "あっつう",
	"失聴": "しっちょう",
	"頭頸部": "とうけいぶ",
	"薬": "くすり",
	"粉薬": "こなぐすり",
	"目薬": "めぐすり",
	"貼り薬": "はりぐすり",
	"塗り薬": "ぬりぐすり",
	"#日前": "にちまえ",
	"#分前": "ふんまえ",
	"間": "あいだ", // 食事と食事の間
	"行ったり": "おこなったり", // 手続きを行ったり (on this site, always 行う)
	// counters after a number, and the weekday in dates such as 1月16日（土）
	"#月": "がつ",
	"（月）": "（げつ）", "（火）": "（か）", "（水）": "（すい）", "（木）": "（もく）",
	"（金）": "（きん）", "（土）": "（ど）", "（日）": "（にち）",
};

/** Text that the pages build at runtime (dates, counts, times), so its kanji are in the list too. */
const EXTRA_TEXT = [
	"2027年1月16日（月）（火）（水）（木）（金）（土）（日）13:00", "12月31日", "5分前", "3時間前", "2日前", "たった今",
	"10件中 3件を表示", "回答 2件", "役に立った 3", "（あなた）", "東京都新宿区", "大阪府大阪市",
];

/** The files whose text is read: the site's scripts (not the generated data files) and index.html. */
function sourceFiles() {
	const walk = (dir) => readdirSync(join(docs, dir), { withFileTypes: true }).flatMap((e) =>
		e.isDirectory() ? walk(join(dir, e.name)) : e.name.endsWith(".js") ? [join(dir, e.name)] : []);
	return [...walk("js").filter((f) => !/readings\.js$|kanji-grades\.js$/.test(f)), "index.html"];
}

/** Every run of Japanese text (with the digits inside it) in the source files' strings (not comments or regexes). */
function japaneseRuns() {
	const runs = new Set(EXTRA_TEXT);
	const STRING = /"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`|'((?:[^'\\\n]|\\.)*)'/g;
	for (const f of sourceFiles()) {
		const src = readFileSync(join(docs, f), "utf8");
		const texts = f.endsWith(".html") ? [src] : [...src.matchAll(STRING)].map((m) => m[1] ?? m[2] ?? m[3]);
		for (const text of texts) {
			for (const m of text.matchAll(/[0-9０-９]*(?:[^\x00-\x7F][0-9０-９]*)+/g)) if (KANJI.test(m[0])) runs.add(m[0]);
		}
	}
	return [...runs];
}

function tokenizer() {
	const require = createRequire(import.meta.url);
	const kuromoji = require("kuromoji");
	return new Promise((resolve, reject) =>
		kuromoji.builder({ dicPath: join(docs, "vendor/kuromoji/dict") }).build((err, t) => (err ? reject(err) : resolve(t))));
}

export async function buildReadings({ quiet = false } = {}) {
	const t = await tokenizer();
	const runs = japaneseRuns();
	const counts = new Map(); // word -> Map(reading -> count), all uses
	const solo = new Map(); // the same, only where the word stands on its own (not after another kanji word)
	const pairs = []; // [word, reading, next word, next reading]
	const compounds = []; // [surface, reading, [token readings]] for runs of kanji words: 吸入 + 薬 → 吸入薬
	const add = (map, key, r) => { const m = map.get(key) ?? new Map(); m.set(r, (m.get(r) ?? 0) + 1); map.set(key, m); };
	const allKanji = (s) => [...s].every((c) => KANJI.test(c));
	for (const run of runs) {
		const tokens = t.tokenize(run).map((tk) => ({
			s: tk.surface_form,
			r: tk.reading && tk.reading !== "*" ? toHiragana(tk.reading) : "",
		}));
		tokens.forEach((tk, i) => {
			if (!KANJI.test(tk.s)) return;
			const prev = tokens[i - 1]?.s ?? "";
			const afterNumber = /[0-9０-９]$/.test(prev);
			const key = afterNumber ? "#" + tk.s : tk.s; // a counter: 1月, 16日, 3件
			add(counts, key, tk.r);
			const alone = !KANJI.test(prev.slice(-1)); // not the end of a compound such as 吸入薬 (stored whole below)
			if (alone) add(solo, key, tk.r);
			if (tokens[i + 1] && !afterNumber && alone) pairs.push([tk.s, tk.r, tokens[i + 1].s, tokens[i + 1].r]);
		});
		// Runs of two or more kanji-only words, stored whole with their readings (if every part has one)
		for (let i = 0; i < tokens.length;) {
			let j = i;
			while (j < tokens.length && allKanji(tokens[j].s) && tokens[j].r) j++;
			if (j - i >= 2) {
				const part = tokens.slice(i, j);
				compounds.push([part.map((x) => x.s).join("|"), part.map((x) => x.r).join("|"), part]); // "|": word boundaries
			}
			i = Math.max(j, i + 1);
		}
	}
	const mostCommon = (m) => [...m].sort((a, b) => b[1] - a[1])[0][0];
	const best = new Map([...counts].map(([w, m]) => [w, mostCommon(solo.get(w) ?? m)]));
	const words = new Map(best);
	// Where a word is read differently from usual, keep it together with the next word.
	for (const [w, r, next, nextR] of pairs) {
		if (r !== best.get(w) && r && (nextR || !KANJI.test(next))) words.set(w + next, r + (nextR || toHiragana(next)));
	}
	// Compounds whole, so the website splits them the same way (職場見学会, not 職場 + 見 + 学会)
	for (const [surface, reading] of compounds) words.set(surface, reading);
	for (const [w, r] of Object.entries(READING_FIXES)) words.set(w, r);

	const lines = [...words].sort(([a], [b]) => a.localeCompare(b, "ja")).map(([w, r]) => `${w}\t${r}`);
	const out = `// GENERATED by docs/tools/build-readings.mjs (run by stamp-versions.mjs). Do not edit by hand:
// fix a reading in READING_FIXES there. The ふりがな word list for the site's own text: "word<TAB>reading"
// per line (an empty reading: no furigana needed; "|" marks the words inside a compound, each with its own
// reading). Built with kuromoji from ${runs.length} runs of text.
export const READINGS = ${JSON.stringify(lines.join("\n"))};
`;
	const file = join(docs, "js/readings.js");
	let before = "";
	try { before = readFileSync(file, "utf8"); } catch { /* first time */ }
	if (out !== before) writeFileSync(file, out);
	if (!quiet) console.log(`js/readings.js: ${words.size} words (${(Buffer.byteLength(out) / 1024).toFixed(0)} KB)${out === before ? ", unchanged" : ""}`);
	return words.size;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await buildReadings();
