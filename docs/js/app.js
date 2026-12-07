// マノリンク web: page shell (header with tabs, light/dark switch) and routing.
// Pages are addressed with the URL hash, e.g. #/events?category=experience, so they work on GitHub Pages
// with no server setup and can be bookmarked and shared.

import { h, mount, arrangeTiles } from "./ui.js";
import { icon } from "./icons.js";
import { homePage, topicMenuPage, infoPage, aboutPage, TOPICS } from "./views/home.js";
import { clinicsPage, schoolsPage } from "./views/rated.js";
import { eventPage } from "./views/events.js";
import { forumListPage, questionPage, askPage } from "./views/forum.js";
import { newsPage } from "./views/news.js";
import { searchPage } from "./views/search.js";
import { loginPage, signupPage, accountPage } from "./views/account.js";
import { auth, currentUser } from "./api.js";

// ---- Tabs along the top (same items and order as the app's sidebar) ----
const NAV = [
	{ label: "仕事", href: "#/career", icon: "work" },
	{ label: "行政", href: "#/gov", icon: "government" },
	{ label: "福祉", href: "#/gov/Welfare", icon: "welfare", sub: true, aria: "行政 の中の 福祉" },
	{ label: "子育て", href: "#/child", icon: "family" },
	{ label: "学校", href: "#/school", icon: "school" },
	{ label: "イベント", href: "#/events", icon: "event" },
	{ label: "医療", href: "#/medicine", icon: "medical" },
	{ label: "ニュース", href: "#/news", icon: "news" },
	{ sep: true },
	{ label: "困っている", href: "#/trouble", icon: "help" },
];
// ManoLink (#/about) is the round button in the lower right corner (index.html), not a tab.

// ---- Routes: [pattern, title, render(params, query)] ----
const ROUTES = [
	[/^$/, "何をしたいですか？", () => homePage()],
	[/^career$/, "仕事", (_, q) => eventPage("career", null, q.get("select"))],
	[/^events$/, "イベント", (_, q) => eventPage("events", q.get("category"), q.get("select"))],
	[/^search$/, null, (_, q) => searchPage(q.get("q"))],
	[/^map$/, "地図で探す", () => eventPage("all")],
	[/^gov$/, "行政", () => topicMenuPage("gov")],
	[/^child$/, "子育て", () => topicMenuPage("child")],
	[/^learn$/, "知りたい", () => topicMenuPage("learn")],
	[/^(gov|child|learn)\/(\w+)$/, null, (m) => infoPage(m[1], m[2])],
	[/^school$/, "学校", () => schoolsPage()],
	[/^medicine$/, "医療", () => clinicsPage()],
	[/^news$/, "ニュース", () => newsPage()],
	[/^trouble$/, "困っている", (_, q) => forumListPage(q.get("q"))],
	[/^trouble\/ask$/, "質問する", () => askPage()],
	[/^trouble\/q\/(\d+)$/, "質問", (m) => questionPage(Number(m[1]))],
	[/^about$/, "ManoLink", () => aboutPage()],
	[/^login$/, "ログイン", () => loginPage()],
	[/^signup$/, "新規登録", () => signupPage()],
	[/^account$/, "アカウント", () => accountPage()],
];

const view = document.getElementById("view");
const titleEl = document.getElementById("page-title");

function buildNav() {
	const nav = document.getElementById("nav");
	mount(nav, NAV.map((n) => n.sep
		? h("div", { class: "sep", "aria-hidden": "true" })
		: h("a", { href: n.href, class: n.sub ? "sub" : null, "aria-label": n.aria ?? null },
			icon(n.icon),
			h("span", {}, n.label))));
}

function highlightNav(path) {
	for (const a of document.querySelectorAll(".account-buttons a, .manolink-button")) {
		if (a.getAttribute("href") === "#/" + path) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
	}
	for (const a of document.querySelectorAll("#nav a")) {
		const target = a.getAttribute("href").slice(2);
		const active = target === path || (target && !target.includes("/") && path.startsWith(target + "/") && !NAV.some((n) => n.href === "#/" + path));
		if (active) {
			a.setAttribute("aria-current", "page");
			a.scrollIntoView({ block: "nearest", inline: "nearest" }); // keep the current tab visible when the row scrolls (phones)
		} else a.removeAttribute("aria-current");
	}
}

async function render() {
	const [path, query] = (location.hash.replace(/^#\/?/, "") || "").split("?");
	const params = new URLSearchParams(query || "");
	const route = ROUTES.find(([re]) => re.test(path));
	highlightNav(path);
	document.body.classList.toggle("home", path === ""); // the top page has its banner instead of a page title

	if (!route) {
		titleEl.textContent = "ページが見つかりません";
		mount(view, h("p", { class: "empty" }, "このページは見つかりませんでした。", h("br"), h("a", { href: "#/" }, "トップページへ戻す")));
		return;
	}
	const [re, title, make] = route;
	const match = re.exec(path);
	const el = await make(match, params);
	titleEl.textContent = title ?? el.dataset.title ?? "マノリンク";
	document.title = `${titleEl.textContent} | マノリンク`;
	mount(view, el);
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

// ---- Account buttons (top right): ログイン / 新規登録, or your nickname and ログアウト when signed in ----
function buildAccountButtons() {
	const me = currentUser();
	mount(document.getElementById("account-buttons"), me
		? [h("a", { class: "btn outline user", href: "#/account", "aria-label": `アカウント：${me.nickname}` }, "👤 ", h("span", { class: "name" }, me.nickname)),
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

buildNav();
buildAccountButtons();
auth.check();
refreshThemeButton();
window.addEventListener("hashchange", render);
render();

export { TOPICS };
