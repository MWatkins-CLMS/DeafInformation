// Building blocks for the "landing page" design used by the top page and the 子育て page:
// a hero banner with the site search, icon category buttons, a banner | 2×2 buttons | banner row,
// and a narrow banner with joined buttons. Styles: the "Top page" sections of css/style.css.

import { h } from "../ui.js";
import { icon } from "../icons.js";
import { searchBar } from "./search.js";
import { signSlot } from "./sign.js";

/** The page's address without its query (#/gov), for its sign space's name. */
const pageKey = () => `page:${location.hash.split("?")[0] || "#/"}`;

/** Big gradient banner: logo (or an icon in a white circle), title, lead, one line of text, and the search bar. */
export function heroBanner({ id, logo = false, iconName, title, lead, sub, searchId }) {
	return h("section", { class: "hero", "aria-labelledby": id },
		h("div", { class: "hero-text" },
			logo
				? h("img", { class: "hero-logo", src: "img/logo.png", alt: "", width: 72, height: 72 })
				: h("span", { class: "hero-logo hero-icon" }, icon(iconName)),
			h("p", { id, class: "hero-title" }, title),
			lead ? h("p", { class: "hero-lead" }, lead) : null,
			sub ? h("p", { class: "hero-sub" }, sub) : null),
		signSlot(pageKey(), title),
		searchBar("", { id: searchId, large: true }));
}

/** Category button: an icon on top, the name, and a circled arrow after it. */
export const categoryButton = ([label, href, iconName]) => h("a", { class: "btn category", href },
	signSlot(`link:${href}`, label, "thumb"),
	icon(iconName),
	h("span", { class: "category-label" }, label, icon("arrowCircle")));

/** An even, centred grid of category buttons (see arrangeTiles in ui.js). items: [label, href, icon] */
export function categoryGrid(items, intro) {
	return [
		intro ? h("p", { class: "center", style: "margin-top:20px" }, ...intro.flatMap((line, i) => (i ? [h("br"), line] : [line]))) : null,
		h("div", { class: "tiles" }, items.map(categoryButton)),
	];
}

/** Three columns: banner | four buttons in a 2×2 grid | banner with a button. Stacks below 1000px. */
export function splitRow({ left, tiles, right }) {
	const banner = (b) => h("section", { class: "side-hero", "aria-labelledby": b.id },
		icon(b.iconName),
		h("p", { id: b.id, class: "side-hero-title" }, b.title),
		h("p", {}, b.text),
		signSlot(`text:banner.${b.id}`, b.title, "side"),
		b.button ? h("a", { class: "btn join", href: b.button[1] }, b.button[0]) : null);
	return h("div", { class: "home-split" },
		banner(left),
		h("div", { class: "tiles quad", "data-max-cols": 2, role: "group", "aria-labelledby": left.id },
			tiles.map(([label, href]) => h("a", { class: "btn", href }, signSlot(`link:${href}`, label, "thumb"), label))),
		banner(right));
}

/** Narrow banner: explanation | joined buttons | one more button. buttons: [label, href, icon] */
export function stripBanner({ id, title, text, buttons, talk }) {
	return h("section", { class: "strip-hero", "aria-labelledby": id },
		h("div", { class: "strip-text" }, h("p", { id, class: "strip-title" }, title), h("p", {}, text), signSlot(`text:strip.${id}`, title, "side")),
		h("div", { class: "split-buttons", role: "group", "aria-label": title },
			buttons.map(([label, href, iconName]) => h("a", { href }, icon(iconName), h("span", {}, label)))),
		h("a", { class: "btn join strip-talk", href: talk[1] }, icon(talk[2]), h("span", {}, talk[0])));
}
