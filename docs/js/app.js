// マノリンク web: page shell (sidebar, top bar, light/dark switch) and routing.
// Pages are addressed with the URL hash, e.g. #/events?category=experience, so they work on GitHub Pages
// with no server setup and can be bookmarked and shared.

import { h, mount } from "./ui.js";
import { homePage, topicMenuPage, infoPage, aboutPage, TOPICS } from "./views/home.js";
import { clinicsPage, schoolsPage } from "./views/rated.js";
import { eventPage } from "./views/events.js";
import { forumListPage, questionPage, askPage } from "./views/forum.js";
import { newsPage } from "./views/news.js";

// ---- Sidebar (same items and order as the app) ----
const NAV = [
	{ label: "仕事", href: "#/career" },
	{ label: "行政", href: "#/gov" },
	{ label: "福祉", href: "#/gov/Welfare", sub: true, aria: "行政 の中の 福祉" },
	{ label: "子育て", href: "#/child" },
	{ label: "学校", href: "#/school" },
	{ label: "イベント", href: "#/events" },
	{ label: "医療", href: "#/medicine" },
	{ label: "ニュース", href: "#/news" },
	{ sep: true },
	{ label: "困っている", href: "#/trouble" },
	{ sep: true },
	{ label: "ManoLink", href: "#/about" },
	{ label: "トップページへ戻す", href: "#/" },
];

// ---- Routes: [pattern, title, render(params, query)] ----
const ROUTES = [
	[/^$/, "何をしたいですか？", () => homePage()],
	[/^career$/, "仕事", () => eventPage("career")],
	[/^events$/, "イベント", (_, q) => eventPage("events", q.get("category"))],
	[/^map$/, "地図で探す", () => eventPage("all")],
	[/^gov$/, "行政", () => topicMenuPage("gov")],
	[/^child$/, "子育て", () => topicMenuPage("child")],
	[/^learn$/, "知りたい", () => topicMenuPage("learn")],
	[/^(gov|child|learn)\/(\w+)$/, null, (m) => infoPage(m[1], m[2])],
	[/^school$/, "学校", () => schoolsPage()],
	[/^medicine$/, "医療", () => clinicsPage()],
	[/^news$/, "ニュース", () => newsPage()],
	[/^trouble$/, "困っている", () => forumListPage()],
	[/^trouble\/ask$/, "質問する", () => askPage()],
	[/^trouble\/q\/(\d+)$/, "質問", (m) => questionPage(Number(m[1]))],
	[/^about$/, "ManoLink", () => aboutPage()],
];

const view = document.getElementById("view");
const titleEl = document.getElementById("page-title");

function buildNav() {
	const nav = document.getElementById("nav");
	mount(nav, NAV.map((n) => n.sep
		? h("div", { class: "sep", "aria-hidden": "true" })
		: h("a", { href: n.href, class: n.sub ? "sub" : null, "aria-label": n.aria ?? null }, n.label)));
}

function highlightNav(path) {
	for (const a of document.querySelectorAll("#nav a")) {
		const target = a.getAttribute("href").slice(2);
		const active = target === path || (target && !target.includes("/") && path.startsWith(target + "/") && !NAV.some((n) => n.href === "#/" + path));
		if (active) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
	}
}

async function render() {
	const [path, query] = (location.hash.replace(/^#\/?/, "") || "").split("?");
	const params = new URLSearchParams(query || "");
	const route = ROUTES.find(([re]) => re.test(path));
	closeMenu();
	highlightNav(path);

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
	window.scrollTo(0, 0);
	view.focus({ preventScroll: true });
}

// ---- Light / dark switch (top right). Follows the device until the user picks one; remembered. ----
const themeButton = document.getElementById("theme-toggle");
function refreshThemeButton() {
	const dark = document.documentElement.dataset.theme === "dark";
	themeButton.textContent = dark ? "☀ ライトモード" : "🌙 ダークモード";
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

// ---- Slide-in sidebar on narrow screens ----
const menuButton = document.getElementById("menu-button");
const backdrop = document.getElementById("backdrop");
function openMenu() { document.body.classList.add("menu-open"); backdrop.hidden = false; menuButton.setAttribute("aria-expanded", "true"); }
function closeMenu() { document.body.classList.remove("menu-open"); backdrop.hidden = true; menuButton.setAttribute("aria-expanded", "false"); }
menuButton.addEventListener("click", () => (document.body.classList.contains("menu-open") ? closeMenu() : openMenu()));
backdrop.addEventListener("click", closeMenu);
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenu(); });

buildNav();
refreshThemeButton();
window.addEventListener("hashchange", render);
render();

export { TOPICS };
