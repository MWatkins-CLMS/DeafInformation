// マノリンク web: page shell (header with tabs, light/dark switch) and routing.
// Pages are addressed with the URL hash, e.g. #/map?type=event, so they work on GitHub Pages
// with no server setup and can be bookmarked and shared.

import { h, mount, arrangeTiles } from "./ui.js";
import { icon } from "./icons.js";
import { homePage, childPage, govPage, learnPage, infoPage, aboutPage, reviewsPage, TOPICS } from "./views/home.js";
import { createEventPage } from "./views/create-event.js";
import { placesMapPage } from "./views/places-map.js";
import { prefecturePage, prefectureWelfarePage, welfareMapPage } from "./views/pref-map.js";
import { medicalPage, medicalGroupPage, medicalShowPage } from "./views/medical.js";
import { lifePage, lifeEventPage } from "./views/life.js";
import { policyPage } from "./views/policies.js";
import { communityPage, communityNewPage, communityTopicPage } from "./views/community.js";
import { pageSignSlot } from "./views/sign.js";
import { placePage, reviewFormPage, savedPage } from "./views/place.js";
import { claimPage, staffPage } from "./views/claim.js";
import { staffReportsPage, staffMembersPage, staffPersonPage } from "./views/staff.js";
import { refreshCounts, newsCount } from "./saved.js";
import { forumListPage, questionPage, askPage } from "./views/forum.js";
import { newsPage } from "./views/news.js";
import { searchPage } from "./views/search.js";
import { loginPage, signupPage, accountPage, confirmEmailPage } from "./views/account.js";
import { auth, currentUser } from "./api.js";
import { furiganaPrefs, setFurigana, setFuriganaSize, setFuriganaLevel, initFurigana, SIZES, LEVELS } from "./furigana.js";
import { chipRow } from "./ui.js";

// ---- Tabs along the top (same items and order as the app's sidebar) ----
const NAV = [
	{ label: "行政", href: "#/gov", icon: "government", children: [{ label: "福祉", href: "#/gov/Welfare", icon: "welfare" }] },
	{ label: "子育て", href: "#/child", icon: "family" },
	{ label: "地図", href: "#/map", icon: "map" }, // 医療・学校・イベント・仕事 together
	{ label: "ニュース", href: "#/news", icon: "news" },
	{ sep: true },
	{ label: "困っている", href: "#/trouble", icon: "help" },
	{ label: "コミュニティ", href: "#/community", icon: "community" }, // opinions and discussion topics
];
// ManoLink (#/about) is the round button in the lower right corner (index.html), not a tab.

// ---- Routes: [pattern, title, render(params, query)] ----
const ROUTES = [
	[/^$/, "何をしたいですか？", () => homePage()],
	[/^search$/, null, (_, q) => searchPage(q.get("q"))],
	[/^events\/new$/, "イベントを作る", () => createEventPage()],
	[/^reviews$/, "口コミ・評価", () => reviewsPage()],
	[/^map$/, "地図", (_, q) => placesMapPage({ type: q.get("type"), category: q.get("category"), select: q.get("select") })],
	[/^gov$/, "行政", () => govPage()],
	[/^child$/, "子育て", () => childPage()],
	[/^learn$/, "学び", () => learnPage()],
	[/^gov\/pref\/([a-z]+)$/, null, (m) => prefecturePage(m[1])],
	[/^gov\/pref\/([a-z]+)\/welfare$/, null, (m) => prefectureWelfarePage(m[1])],
	[/^welfare$/, "福祉", () => welfareMapPage()],
	[/^medical$/, "医療", () => medicalPage()],
	[/^life$/, "ライフイベントから探す", () => lifePage()],
	[/^life\/(\w+)$/, null, (m) => lifeEventPage(m[1])],
	[/^policy\/(\w+)$/, null, (m) => policyPage(m[1])],
	[/^medical\/show$/, "伝えたいこと", () => medicalShowPage()],
	[/^medical\/(\w+)$/, null, (m) => medicalGroupPage(m[1])],
	[/^(gov|child|learn)\/(\w+)$/, null, (m) => infoPage(m[1], m[2])],
	[/^community$/, "コミュニティ", (_, q) => communityPage(q.get("q"))],
	[/^community\/new$/, "話題を投稿する", () => communityNewPage()],
	[/^community\/t\/(\d+)$/, "コミュニティ", (m) => communityTopicPage(Number(m[1]))],
	[/^news$/, "ニュース", () => newsPage()],
	[/^trouble$/, "困っている", (_, q) => forumListPage(q.get("q"))],
	[/^trouble\/ask$/, "質問する", () => askPage()],
	[/^trouble\/q\/(\d+)$/, "質問", (m) => questionPage(Number(m[1]))],
	[/^about$/, "ManoLink", () => aboutPage()],
	[/^place\/([a-z0-9-]+)$/, null, (m) => placePage(m[1])],
	[/^place\/([a-z0-9-]+)\/review$/, null, (m) => reviewFormPage(m[1])],
	[/^place\/([a-z0-9-]+)\/claim$/, null, (m) => claimPage(m[1])],
	[/^staff\/reports$/, "通報の確認", () => staffReportsPage()],
	[/^staff\/members\/(\w+)$/, "スタッフの投稿の履歴", (m) => staffPersonPage(m[1])],
	[/^staff\/members$/, "スタッフの管理", () => staffMembersPage()],
	[/^staff$/, "公式プロフィールの確認", () => staffPage()],
	[/^saved$/, "保存したもの", () => savedPage()],
	[/^login$/, "ログイン", (_, q) => loginPage(q.get("next"), q.get("unlock"))],
	[/^confirm-email$/, "メールアドレスの確認", (_, q) => confirmEmailPage(q.get("token"))],
	[/^signup$/, "新規登録", (_, q) => signupPage(q.get("next"))],
	[/^account$/, "アカウント", () => accountPage()],
];

const view = document.getElementById("view");
const titleEl = document.getElementById("page-title");

function buildNav() {
	const nav = document.getElementById("nav");
	const tab = (n) => h("a", { class: "tab", href: n.href }, icon(n.icon), h("span", {}, n.label));
	mount(nav, NAV.map((n) => n.sep ? h("div", { class: "sep", "aria-hidden": "true" })
		: n.children ? tabWithMenu(n, tab(n))
		: tab(n)));
}

// ---- Dropdown under a tab (行政 → 福祉). Hover opens it; the ▾ button opens it for touch screens and keyboards. ----
// The menu is positioned "fixed" under its tab, so the sideways-scrolling tab row on phones doesn't cut it off.
let openMenu = null;
function tabWithMenu(n, link) {
	const id = `menu-${n.href.slice(2)}`;
	const menu = h("div", { class: "dropdown", id, hidden: true },
		n.children.map((c) => h("a", { class: "dropdown-item", href: c.href }, icon(c.icon), h("span", {}, c.label))));
	const caret = h("button", {
		class: "caret", type: "button", "aria-expanded": "false", "aria-controls": id, "aria-label": `${n.label}のメニュー`,
		// A click right after the mouse opened it by hovering keeps it open (instead of closing it again).
		onclick: () => { if (openedByHover) openedByHover = false; else if (group.classList.contains("open")) close(); else open(); },
	}, h("span", { "aria-hidden": "true" }, "▾"));
	const group = h("div", { class: "tab-group" }, link, caret, menu);

	function open() {
		if (openMenu && openMenu !== close) openMenu();
		const r = group.getBoundingClientRect();
		menu.style.left = `${Math.max(8, Math.min(r.left, innerWidth - 190))}px`;
		menu.style.top = `${r.bottom}px`;
		menu.hidden = false;
		group.classList.add("open");
		caret.setAttribute("aria-expanded", "true");
		openMenu = close;
	}
	function close() {
		openedByHover = false;
		menu.hidden = true;
		group.classList.remove("open");
		caret.setAttribute("aria-expanded", "false");
		if (openMenu === close) openMenu = null;
	}
	let leaveTimer = 0, openedByHover = false;
	group.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { clearTimeout(leaveTimer); if (menu.hidden) { open(); openedByHover = true; } } });
	group.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") leaveTimer = setTimeout(close, 150); });
	group.addEventListener("focusout", (e) => { if (!group.contains(e.relatedTarget)) close(); });
	group.addEventListener("keydown", (e) => { if (e.key === "Escape" && !menu.hidden) { close(); caret.focus(); } });
	return group;
}
const closeMenus = () => openMenu?.();
window.addEventListener("scroll", closeMenus, { passive: true });
document.getElementById("nav").addEventListener("scroll", closeMenus, { passive: true });
document.addEventListener("click", (e) => { if (!e.target.closest(".tab-group")) closeMenus(); });

function highlightNav(path) {
	for (const a of document.querySelectorAll(".account-buttons a, .manolink-button, #saved-link")) {
		if (a.getAttribute("href") === "#/" + path) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
	}
	// Tabs: "page" on the tab of this exact page; "true" on the tab whose section this page is in (行政 on 福祉).
	for (const a of document.querySelectorAll("#nav .tab")) {
		const target = a.getAttribute("href").slice(2);
		const current = target === path ? "page" : target && path.startsWith(target + "/") ? "true" : null;
		if (current) {
			a.setAttribute("aria-current", current);
			a.scrollIntoView({ block: "nearest", inline: "nearest" }); // keep the current tab visible when the row scrolls (phones)
		} else a.removeAttribute("aria-current");
	}
	for (const a of document.querySelectorAll("#nav .dropdown-item")) {
		if (a.getAttribute("href") === "#/" + path) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
	}
}

async function render() {
	const [path, query] = (location.hash.replace(/^#\/?/, "") || "").split("?");
	const params = new URLSearchParams(query || "");
	const route = ROUTES.find(([re]) => re.test(path));
	highlightNav(path);
	closeMenus();

	if (!route) {
		titleEl.textContent = "ページが見つかりません";
		document.title = "ページが見つかりません | マノリンク";
		mount(view, h("p", { class: "empty" }, "このページは見つかりませんでした。", h("br"), h("a", { href: "#/" }, "トップページへ戻す")));
		return;
	}
	const [re, title, make] = route;
	const match = re.exec(path);
	const el = await make(match, params);
	titleEl.textContent = title ?? el.dataset.title ?? "マノリンク";
	document.title = `${titleEl.textContent} | マノリンク`;
	const hasHero = !!el.querySelector(".hero, .community-hero");
	// 手話: a space for a sign-language video at the top of each page (pages with a hero banner have it there)
	const NO_PAGE_SIGN = /^(map|search|events\/new|login|confirm-email|signup|account|trouble\/q\/|community\/t\/|medical\/show|place\/|saved|staff)/;
	mount(view, el);
	if (!hasHero && !NO_PAGE_SIGN.test(path)) {
		const slot = pageSignSlot(path, titleEl.textContent);
		const header = el.querySelector(":scope > .page-header"); // under the blue title bar, if the page has one
		if (header) header.after(slot); else el.prepend(slot);
	}
	document.body.classList.toggle("has-hero", hasHero); // pages with a hero banner show it instead of the page title
	arrangeTiles();
	window.scrollTo(0, 0);
	view.focus({ preventScroll: true });
}

// ---- Light / dark switch (top right). Follows the device until the user picks one; remembered. ----
const themeButton = document.getElementById("theme-toggle");
function refreshThemeButton() {
	const dark = document.documentElement.dataset.theme === "dark";
	mount(themeButton, dark ? "☀" : "🌙", h("span", { class: "label" }, dark ? "ライトモード" : "ダークモード"));
	themeButton.setAttribute("aria-label", dark ? "ライトモードに切り替える" : "ダークモードに切り替える");
}
themeButton.addEventListener("click", () => {
	const dark = document.documentElement.dataset.theme !== "dark";
	document.documentElement.dataset.theme = dark ? "dark" : "light";
	localStorage.setItem("app-theme", dark ? "dark" : "light");
	refreshThemeButton();
});
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", (e) => {
	if (localStorage.getItem("app-theme")) return; // the user chose one
	document.documentElement.dataset.theme = e.matches ? "dark" : "light";
	refreshThemeButton();
});

// ---- 表示設定 (top right): ふりがな on/off and its size. Remembered in this browser. ----
const settingsButton = document.getElementById("settings-toggle");
const settingsPanel = document.getElementById("settings-panel");
mount(settingsButton, icon("settings"), h("span", { class: "label" }, "表示設定"));
function setSettingsOpen(open) {
	settingsPanel.hidden = !open;
	settingsButton.setAttribute("aria-expanded", String(open));
}
settingsButton.addEventListener("click", () => setSettingsOpen(settingsPanel.hidden));
document.addEventListener("click", (e) => { if (!e.target.closest(".settings-group")) setSettingsOpen(false); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !settingsPanel.hidden) { setSettingsOpen(false); settingsButton.focus(); } });
{
	const status = h("p", { class: "small settings-status", "aria-live": "polite" });
	const onOff = chipRow([{ key: true, label: "表示する" }, { key: false, label: "表示しない" }], (k) => k === furiganaPrefs.on, async (k) => {
		if (k === furiganaPrefs.on) return;
		status.textContent = k ? "ふりがなを準備しています…（はじめての時は少し時間がかかります）" : "";
		const p = setFurigana(k);
		onOff.refresh();
		try { await p; status.textContent = ""; }
		catch { status.textContent = "ふりがなの準備ができませんでした。インターネット接続を確認して、もう一度お試しください。"; await setFurigana(false); onOff.refresh(); }
	}, "ふりがな");
	// ふりがなの大きさ: a slider with four stops — 小さい, ふつう, 大きい, とても大きい
	const sizeNameEl = h("strong", {});
	const sizeSlider = h("input", {
		type: "range", id: "furigana-size", min: 0, max: SIZES.length - 1, step: 1, value: furiganaPrefs.size,
		oninput: () => { setFuriganaSize(Number(sizeSlider.value)); showSize(); },
	});
	function showSize() {
		const s = SIZES[Number(sizeSlider.value)];
		sizeNameEl.textContent = s.label;
		sizeSlider.setAttribute("aria-valuetext", s.label);
		stops.forEach((el, i) => el.classList.toggle("on", i === Number(sizeSlider.value)));
	}
	// Under each stop, an あ at that size (tapping one also picks it); the name is shown above the slider
	const stops = SIZES.map((s, i) => h("button", {
		type: "button", class: "stop", tabindex: -1, "aria-hidden": "true", title: s.label, style: `font-size:${12 + i * 4}px;left:${(i / (SIZES.length - 1)) * 100}%`,
		onclick: () => { sizeSlider.value = i; setFuriganaSize(i); showSize(); },
	}, "あ"));
	showSize();
	const sizeBox = h("div", { class: "level-box" },
		h("label", { for: "furigana-size" }, "大きさ：", sizeNameEl),
		sizeSlider,
		h("div", { class: "size-stops" }, stops));
	// 読める漢字のレベル: a slider from すべて (every kanji) to 中学・高校以上 (only kanji outside the 常用漢字)
	const levelName = h("strong", { class: "level-name" });
	const levelNote = h("p", { class: "small level-note" });
	const slider = h("input", {
		type: "range", id: "furigana-level", min: 0, max: LEVELS.length - 1, step: 1, value: furiganaPrefs.level,
		"aria-describedby": "furigana-level-note",
		oninput: () => { showLevel(); setFuriganaLevel(Number(slider.value)); },
	});
	levelNote.id = "furigana-level-note";
	function showLevel() {
		const l = LEVELS[Number(slider.value)];
		levelName.textContent = l.label;
		levelNote.textContent = l.note;
		slider.setAttribute("aria-valuetext", l.label);
	}
	showLevel();
	const levelBox = h("div", { class: "level-box" },
		h("label", { for: "furigana-level" }, "読める漢字のレベル：", levelName),
		slider,
		h("div", { class: "level-ends", "aria-hidden": "true" }, h("span", {}, "すべて"), h("span", {}, "小学校"), h("span", {}, "中学・高校")),
		levelNote);
	mount(settingsPanel,
		h("h2", {}, "ふりがな"),
		h("p", { class: "small" }, "漢字の上に読みがなを表示します。"),
		onOff.el,
		h("h2", {}, "ふりがなをつける漢字"),
		levelBox,
		h("h2", {}, "ふりがなの大きさ"),
		sizeBox,
		h("p", { class: "settings-sample" }, "例：", "手話通訳を申し込む。処方箋と錠剤。"),
		status);
}
initFurigana();

// ---- Account buttons (top right): ログイン / 新規登録, or your nickname and ログアウト when signed in ----
function buildAccountButtons() {
	const me = currentUser();
	const todo = (me?.todo?.reports ?? 0) + (me?.todo?.claims ?? 0); // staff only
	mount(document.getElementById("account-buttons"), me
		? [h("a", { class: "btn outline user", href: "#/account", "aria-label": `アカウント：${me.nickname}${todo ? `（スタッフの確認待ち${todo}件）` : ""}` }, "👤 ", h("span", { class: "name", "data-no-furigana": "" }, me.nickname),
			todo ? h("span", { class: "staff-todo", title: "スタッフの確認待ち" }, String(todo)) : null),
			h("button", { class: "btn primary", type: "button", onclick: async () => { await auth.logout(); location.hash = "#/"; } }, "ログアウト")]
		: [h("a", { class: "btn outline", href: "#/login" }, "ログイン"), h("a", { class: "btn primary", href: "#/signup" }, "新規登録")]);
}
// Signed in or out (here, or the server said the session expired): redraw the buttons and the page.
window.addEventListener("auth-changed", () => { buildAccountButtons(); render(); });

// Re-arrange button groups whenever the page area changes width (window resized, phone turned sideways).
let lastWidth = 0;
new ResizeObserver(([entry]) => {
	const w = Math.round(entry.contentRect.width);
	if (w !== lastWidth) { lastWidth = w; arrangeTiles(); }
}).observe(view);

// The header's height as --header-h, for things that stay in view below it (the 地図 page's map on desktop).
new ResizeObserver(([e]) => document.documentElement.style.setProperty("--header-h", `${Math.round(e.target.getBoundingClientRect().height)}px`))
	.observe(document.querySelector(".site-header"));

// ---- 保存 (top right): saved places and threads; the number is how many have something new ----
const savedLink = document.getElementById("saved-link");
async function refreshSavedBadge(force = false) {
	let n = 0;
	try { n = newsCount(await refreshCounts(force)); } catch { /* keep 0 */ }
	mount(savedLink, "☆", h("span", { class: "label" }, "保存"), n ? h("span", { class: "news-count" }, String(n)) : null);
	savedLink.setAttribute("aria-label", n ? `保存したもの（お知らせ${n}件）` : "保存したもの");
}
window.addEventListener("saved-changed", () => refreshSavedBadge());
window.addEventListener("hashchange", () => refreshSavedBadge());

buildNav();
buildAccountButtons();
refreshSavedBadge(true);
auth.check();
refreshThemeButton();
window.addEventListener("hashchange", render);
render();

export { TOPICS };
