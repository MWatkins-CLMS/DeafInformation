// The filter box used above every list (医療, 学校, ニュース, 行政 / 子育て / 学び information):
// a keyword box that is always there, and a 絞り込み bar that opens a panel of chip groups.
// Same look as the イベント page's filters (.filter-bar / .filter-panel in css/style.css).

import { h, chipRow } from "../ui.js";
import { fold } from "./search.js";

/** Prefecture in an address or a prefecture field ("〒532-0002 大阪府大阪市…" → "大阪府"), or "". */
export function prefectureOf(text) {
	return String(text ?? "").match(/北海道|東京都|京都府|大阪府|[^\s\d〒\-ー]{2,3}県/)?.[0] ?? "";
}

/** Chip options for the distinct values of items, in first-seen order: [{ key, label }]. */
export function optionsFrom(items, valueOf) {
	const seen = [...new Set(items.map(valueOf).filter(Boolean))];
	return seen.map((v) => ({ key: v, label: v }));
}

export const RATING_OPTIONS = [{ key: 0, label: "すべて" }, { key: 3, label: "★3以上" }, { key: 4, label: "★4以上" }, { key: 5, label: "★5" }];

/**
 * groups: [{ key, title, options: [{ key, label }], multi }] — a multi group is a Set of keys (empty = all);
 * a single group starts on its first option. Groups with one option or fewer are left out.
 * onChange() runs after every change; then call report(total, shown) with the result.
 * Returns { el, state, keywordMatches(...texts), report }.
 */
export function listFilter({ name, placeholder, groups = [], onChange }) {
	groups = groups.filter((g) => g.options.length > 1);
	const state = { q: "" };
	const initial = () => { for (const g of groups) state[g.key] = g.multi ? new Set() : g.options[0].key; state.q = ""; };
	initial();

	const keyword = h("input", {
		class: "search", type: "search", placeholder, "aria-label": `${name}をキーワードで絞り込む`, autocomplete: "off",
		oninput: () => { state.q = keyword.value; changed(); },
	});
	const rows = groups.map((g) => chipRow(g.options,
		(k) => (g.multi ? state[g.key].has(k) : state[g.key] === k),
		(k) => {
			if (g.multi) state[g.key].has(k) ? state[g.key].delete(k) : state[g.key].add(k);
			else state[g.key] = k;
			changed();
		}, g.title));

	const summaryEl = h("span", { class: "summary" });
	const countEl = h("div", { class: "result-count", "aria-live": "polite" });
	const clear = h("button", { class: "chip", type: "button", onclick: () => { initial(); keyword.value = ""; changed(); } }, "条件をクリア");
	const panel = h("div", { class: "filter-panel", hidden: true },
		groups.flatMap((g, i) => [h("h4", {}, g.title + (g.multi ? "（複数選択できます）" : "")), rows[i].el]));
	const toggle = groups.length ? h("button", {
		class: "chip", type: "button", "aria-expanded": "false",
		onclick: () => {
			panel.hidden = !panel.hidden;
			toggle.textContent = panel.hidden ? "開く ▼" : "閉じる ▲";
			toggle.setAttribute("aria-expanded", String(!panel.hidden));
		},
	}, "開く ▼") : null;

	function changed() {
		rows.forEach((r) => r.refresh());
		const parts = [];
		if (state.q.trim()) parts.push(`「${state.q.trim()}」`);
		for (const g of groups) {
			if (g.multi) for (const o of g.options) { if (state[g.key].has(o.key)) parts.push(o.label); }
			else if (state[g.key] !== g.options[0].key) parts.push(g.options.find((o) => o.key === state[g.key])?.label);
		}
		summaryEl.textContent = parts.length ? parts.join("・") : "条件なし（すべて表示）";
		clear.hidden = !parts.length;
		onChange();
	}

	/** True when every word of the keyword appears in one of the texts (width, case and kana folded). */
	function keywordMatches(...texts) {
		const words = fold(state.q).split(/\s+/).filter(Boolean);
		if (!words.length) return true;
		const hay = fold(texts.join(" "));
		return words.every((w) => hay.includes(w));
	}

	/** note (optional): added after the count, e.g. why some are not shown. */
	function report(total, shown, note = "") {
		countEl.textContent = `${total}件中 ${shown}件を表示` + note;
	}

	const el = h("div", { class: "list-filter", role: "search", "aria-label": `${name}の絞り込み` },
		h("div", { class: "list-filter-keyword" }, keyword),
		h("div", { class: "filter-bar" },
			h("div", { style: "flex:1" }, h("strong", { class: "small" }, "絞り込み"), h("br"), summaryEl),
			clear, toggle),
		panel, countEl);
	queueMicrotask(changed); // draws the summary and the list once the caller has set up
	return { el, state, keywordMatches, report };
}

/** Matches a rating summary against a minimum (0 = any). */
export function passesRating(summary, minStars) {
	if (!minStars) return true;
	return summary?.count > 0 && Math.round(summary.average * 10) / 10 >= minStars;
}
