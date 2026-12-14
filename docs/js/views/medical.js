// 医療 (#/medical): words used at hospitals and pharmacies — look them up, learn them by group (痛み,
// 薬の飲み方, 薬の種類, 注意すること), and collect what you want to say into 「伝えたいこと」, which opens in
// large text (#/medical/show) to show a doctor, pharmacist or receptionist. The list stays in this browser.

import { h, mount } from "../ui.js";
import { icon } from "../icons.js";
import { categoryGrid } from "./layout.js";
import { fold } from "./search.js";
import { MEDICAL_GROUPS, MEDICAL_WORDS } from "../medical-words.js";
import { medicalPicture } from "../medical-pictures.js";
import { signSlot, signBackground } from "./sign.js";

const groupOf = (key) => MEDICAL_GROUPS.find((g) => g.key === key);

// ---- 伝えたいこと: ids of the chosen words, and a note written by the user (localStorage) ----
const say = {
	ids: () => { try { return JSON.parse(localStorage.getItem("medical-say")) ?? []; } catch { return []; } },
	has: (id) => say.ids().includes(id),
	toggle(id) {
		const ids = say.ids();
		localStorage.setItem("medical-say", JSON.stringify(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
		window.dispatchEvent(new Event("medical-say-changed"));
	},
	clear() { localStorage.removeItem("medical-say"); localStorage.removeItem("medical-say-note"); window.dispatchEvent(new Event("medical-say-changed")); },
	note: { get: () => localStorage.getItem("medical-say-note") ?? "", set: (v) => localStorage.setItem("medical-say-note", v) },
};

/** "伝えたいこと：3件　[大きく表示して見せる]" — kept up to date while the page is open. */
function sayBar() {
	const count = h("strong", {});
	const bar = h("div", { class: "say-bar", role: "status" },
		icon("say"), h("span", {}, "伝えたいこと：", count),
		h("a", { class: "btn primary", href: "#/medical/show" }, "大きく表示して見せる"));
	const refresh = () => {
		if (!bar.isConnected && bar.dataset.shown) { window.removeEventListener("medical-say-changed", refresh); return; } // left the page
		count.textContent = `${say.ids().length}件`;
	};
	refresh();
	requestAnimationFrame(() => { bar.dataset.shown = "1"; });
	window.addEventListener("medical-say-changed", refresh);
	return bar;
}

/** One word: its picture, the word, its reading, what it means, the sentence to show, and a button to add it. */
function wordCard(w, showGroup = false) {
	const button = h("button", { class: "chip say-toggle", type: "button", onclick: () => { say.toggle(w.id); refresh(); } });
	function refresh() {
		const on = say.has(w.id);
		button.textContent = on ? "✓ 伝えたいことに入っています" : "＋ 伝えたいことに入れる";
		button.setAttribute("aria-pressed", String(on));
	}
	refresh();
	return h("article", { class: "card med-word" },
		h("div", { class: "med-pic-box" }, medicalPicture(w.word), signSlot(`text:medical.word.${w.word}`, w.word, "side")),
		h("div", { class: "med-word-body" },
		h("div", { class: "med-word-head" },
			h("h3", { "data-no-furigana": "" }, w.word),
			w.reading ? h("span", { class: "med-reading" }, w.reading) : null,
			showGroup ? h("span", { class: "kind-tag" }, groupOf(w.group).label) : null),
		h("p", { class: "med-meaning" }, w.meaning),
		h("p", { class: "med-say" }, h("span", { class: "small muted" }, "伝える文："), w.say),
		button));
}

// ---- #/medical ----
export function medicalPage() {
	const results = h("section", { class: "section med-results", "aria-live": "polite", hidden: true });
	const input = h("input", {
		id: "medical-search", type: "search", maxlength: 50, autocomplete: "off", enterkeyhint: "search",
		placeholder: "言葉を入力", "aria-label": "病院・薬局で使う言葉を入力",
		oninput: () => find(),
	});
	function find() {
		const words = fold(input.value).split(/\s+/).filter(Boolean);
		if (!words.length) { results.hidden = true; mount(results); return; }
		const hits = MEDICAL_WORDS.filter((w) => {
			const hay = fold([w.word, w.reading, w.meaning, w.say, groupOf(w.group).label].join(" "));
			return words.every((x) => hay.includes(x));
		});
		results.hidden = false;
		mount(results,
			h("h2", {}, `「${input.value.trim()}」の言葉（${hits.length}件）`),
			hits.length ? hits.map((w) => wordCard(w, true))
				: h("p", { class: "empty" }, "見つかりませんでした。下のボタンから、言葉を種類ごとに見られます。"));
	}

	return h("div", { "data-title": "医療" },
		signBackground(h("section", { class: "hero", "aria-labelledby": "medical-hero-title" },
			h("div", { class: "hero-text" },
				h("span", { class: "hero-logo hero-icon" }, icon("medical")),
				h("p", { id: "medical-hero-title", class: "hero-title long" }, "病院・薬局で使う言葉を調べる・学ぶ"),
				h("p", { class: "hero-sub" }, "わからない言葉を調べたり、伝えたいことをまとめて、大きく表示して見せたりできます。")),
			h("form", { class: "search-bar large", role: "search", onsubmit: (e) => { e.preventDefault(); find(); results.scrollIntoView({ behavior: "smooth", block: "start" }); } },
				icon("search"), input, h("button", { class: "btn primary", type: "submit" }, "検索"))), "page:#/medical"),
		results,
		categoryGrid(MEDICAL_GROUPS.map((g) => [g.label, `#/medical/${g.key}`, g.icon]), ["言葉を種類から選んでください"]),
		h("div", { class: "section med-bottom" },
			sayBar(),
			h("p", { class: "small" }, "言葉の「＋ 伝えたいことに入れる」を押すと、病院や薬局で見せるリストに入ります。"),
			h("a", { class: "btn outline", href: "#/map?type=clinic" }, "病院を地図で探す")));
}

// ---- #/medical/<group> ----
export function medicalGroupPage(key) {
	const g = groupOf(key);
	if (!g) return h("p", { class: "empty", "data-title": "ページが見つかりません" }, "このページは見つかりませんでした。");
	const others = MEDICAL_GROUPS.filter((x) => x.key !== key);
	return h("div", { "data-title": g.label },
		h("div", { class: "page-header" }, h("h2", {}, icon(g.icon), " ", g.label), h("p", {}, g.lead)),
		h("div", { class: "section med-page" },
			sayBar(),
			MEDICAL_WORDS.filter((w) => w.group === key).map((w) => wordCard(w)),
			h("p", { class: "small muted" }, "ここの説明は一般的なものです。薬の飲み方や使い方は、医師・薬剤師の指示にしたがってください。"),
			h("nav", { class: "chip-links", "aria-label": "ほかの種類" },
				h("a", { class: "chip-link", href: "#/medical" }, "← 医療のトップ"),
				others.map((x) => h("a", { class: "chip-link", href: `#/medical/${x.key}` }, x.label)))));
}

// ---- #/medical/show: large text to show staff ----
export function medicalShowPage() {
	const list = h("ol", { class: "say-list" });
	const note = h("textarea", {
		id: "say-note", rows: 3, maxlength: 500, placeholder: "例：きのうの夜から、右の下の歯がズキズキ痛みます。",
		oninput: () => say.note.set(note.value),
	});
	note.value = say.note.get();
	function draw() {
		const chosen = say.ids().map((id) => MEDICAL_WORDS.find((w) => w.id === id)).filter(Boolean);
		mount(list, chosen.length
			? chosen.map((w) => h("li", {}, h("span", {}, w.say),
				h("button", { class: "chip", type: "button", "aria-label": `「${w.say}」をリストから消す`, onclick: () => { say.toggle(w.id); draw(); } }, "✕")))
			: h("li", { class: "say-empty" }, "まだ何も入っていません。言葉のページで「＋ 伝えたいことに入れる」を押してください。"));
	}
	draw();
	return h("div", { "data-title": "伝えたいこと", class: "say-show" },
		h("div", { class: "say-card" },
			h("p", { class: "say-to" }, "医師・薬剤師・受付の方へ"),
			h("p", { class: "say-main" }, "私は耳がきこえません（きこえにくいです）。", h("br"), "筆談か、ゆっくり口を大きく動かして話してください。"),
			list,
			h("label", { for: "say-note", class: "say-note-label" }, "ほかに伝えたいこと（自分で書けます）"),
			note),
		h("div", { class: "section", style: "display:flex;gap:10px;flex-wrap:wrap;justify-content:center" },
			h("a", { class: "btn outline", href: "#/medical" }, "言葉をさがす"),
			h("button", { class: "btn danger", type: "button", onclick: () => { if (confirm("伝えたいことのリストと、書いた文を消しますか？")) { say.clear(); note.value = ""; draw(); } } }, "リストを空にする")));
}
