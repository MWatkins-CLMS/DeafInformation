// Small helpers for building the page safely. All user/server text goes through text nodes, never innerHTML.

/** Creates an element: h("div", { class: "card", onclick: fn }, child1, "text", ...). */
export function h(tag, attrs = {}, ...children) {
	const el = document.createElement(tag);
	for (const [k, v] of Object.entries(attrs ?? {})) {
		if (v === null || v === undefined || v === false) continue;
		if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
		else if (k === "class") el.className = v;
		else if (k === "style") el.style.cssText = v;
		else el.setAttribute(k, v === true ? "" : v);
	}
	for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) el.append(c instanceof Node ? c : String(c));
	return el;
}

/** Replaces everything inside el. */
export function mount(el, ...children) {
	el.replaceChildren(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
}

/** Red error banner (hidden when message is empty). Screen readers announce it. */
export function statusBanner() {
	const el = h("div", { class: "status", role: "alert", hidden: true });
	el.show = (msg) => { el.textContent = msg ?? ""; el.hidden = !msg; };
	return el;
}

/** Blue header bar with a title and optional description (like the app's page headers). */
export function pageHeader(title, description) {
	return h("div", { class: "page-header" }, h("h2", {}, title), description ? h("p", {}, description) : null);
}

/** A row of toggle chips. options: [{ key, label }]; isOn(key) -> bool; onToggle(key). Returns { el, refresh }. */
export function chipRow(options, isOn, onToggle, label) {
	const buttons = options.map((o) => h("button", { class: "chip", type: "button", onclick: () => { onToggle(o.key); refresh(); } }, o.label));
	const el = h("div", { class: "chips", role: "group", "aria-label": label }, buttons);
	function refresh() { options.forEach((o, i) => buttons[i].setAttribute("aria-pressed", String(!!isOn(o.key)))); }
	refresh();
	return { el, refresh };
}

/** Five tappable stars for "your rating" (0 = not rated). onTap(star) is called with 1-5. */
export function starButtons(rating, onTap) {
	const wrap = h("span", { class: "stars", role: "group", "aria-label": "あなたの評価" });
	for (let s = 1; s <= 5; s++) {
		wrap.append(h("button", {
			class: "star", type: "button", "aria-label": `星${s}つ`, "aria-pressed": String(rating >= s), onclick: () => onTap(s),
		}, rating >= s ? "★" : "☆"));
	}
	wrap.append(h("span", { class: "small", style: "margin-left:8px" }, rating ? `${rating} / 5` : "未評価"));
	return wrap;
}

/** "★ 4.3 / 5（12件）" or "まだ評価はありません" (same as the app's AverageText). */
export function averageText(avg, count) {
	return count ? `★ ${avg.toFixed(1)} / 5（${count}件）` : "まだ評価はありません";
}

/** "2027年1月16日（土）13:00" in Japan time. */
export function jpDateTime(iso) {
	const d = new Date(iso);
	const p = Object.fromEntries(new Intl.DateTimeFormat("ja-JP", {
		timeZone: "Asia/Tokyo", year: "numeric", month: "numeric", day: "numeric", weekday: "short", hour: "numeric", minute: "2-digit", hour12: false,
	}).formatToParts(d).map((x) => [x.type, x.value]));
	return `${p.year}年${p.month}月${p.day}日（${p.weekday}）${p.hour}:${p.minute}`;
}

/** "2026年12月1日" in Japan time, from unix seconds. */
export function jpDate(unixSeconds) {
	return new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", year: "numeric", month: "long", day: "numeric" }).format(new Date(unixSeconds * 1000));
}

/** "たった今", "5分前", "3時間前", "2日前" or a date (same as the app's ForumText.TimeAgo). */
export function timeAgo(unixSeconds) {
	const age = Date.now() / 1000 - unixSeconds;
	if (age < 60) return "たった今";
	if (age < 3600) return `${Math.floor(age / 60)}分前`;
	if (age < 86400) return `${Math.floor(age / 3600)}時間前`;
	if (age < 86400 * 30) return `${Math.floor(age / 86400)}日前`;
	return jpDate(unixSeconds);
}

/**
 * Number of columns for n buttons when at most max fit side by side: all in one row if they fit,
 * otherwise the largest number that divides n evenly (6 → 3×2 or 2×3), so every row is full.
 * When n has no such divisor (5, 7, …), rows as even as possible (5 → 3 + 2), the last row centred.
 */
export function tileColumns(n, max) {
	if (n <= max) return n;
	for (let c = max; c >= 2; c--) if (n % c === 0) return c;
	const rows = Math.ceil(n / max);
	return Math.ceil(n / rows);
}

/** Sets --cols on every .tiles group on the page, from the width available and the button width. */
export function arrangeTiles() {
	for (const t of document.querySelectorAll(".tiles")) {
		const cs = getComputedStyle(t);
		const w = parseFloat(cs.getPropertyValue("--tile-w"));
		const gap = parseFloat(cs.getPropertyValue("--gap"));
		const room = t.parentElement.clientWidth - 24; // the group's side padding
		const fit = Math.max(1, Math.floor((room + gap) / (w + gap)));
		const max = t.dataset.maxCols ? Math.min(fit, Number(t.dataset.maxCols)) : fit; // data-max-cols="2": never wider than 2
		t.style.setProperty("--cols", tileColumns(t.children.length, max));
	}
}

/** ✓ スタッフ, after the name on a post by ManoLink staff. Only the server sets post.staff (ratings-api/src/names.ts). */
export const staffMark = (post) => (post.staff ? h("span", { class: "staff-mark", title: "マノリンクのスタッフの投稿です" }, "✓ スタッフ") : null);
