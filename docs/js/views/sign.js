// Spaces for 手話 (sign-language) videos and pictures, placed next to buttons and explanations across the site.
// Which file goes in which space is listed in js/sign-media.js; a space without a file shows a dashed
// placeholder with its name (or nothing, if SHOW_EMPTY_SIGN_SPACES is false).
//
// Sizes: "wide" (default: under a page's explanation, 16:9), "side" (beside a card's text), "thumb" (inside a
// button: the video loops silently without controls, since the button itself is the link).

import { h } from "../ui.js";
import { icon } from "../icons.js";
import { SIGN_MEDIA, SHOW_EMPTY_SIGN_SPACES } from "../sign-media.js";

const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A sign space. key: its name in sign-media.js; label: what it explains (for screen readers). */
export function signSlot(key, label = "", size = "wide") {
	const media = SIGN_MEDIA[key];
	const cls = `sign-slot sign-${size}`;
	if (!media) {
		if (!SHOW_EMPTY_SIGN_SPACES) return null;
		return h("div", { class: `${cls} sign-empty`, "data-sign-key": key, title: `手話の動画・画像を入れる場所：${key}`, "aria-hidden": "true", "data-no-furigana": "" },
			icon("sign"),
			h("span", { class: "sign-empty-label" }, "手話（準備中）"),
			size === "thumb" ? null : h("span", { class: "sign-empty-key" }, key));
	}
	if (media.video) {
		const thumb = size === "thumb";
		const video = h("video", {
			class: cls, src: media.video, poster: media.poster, playsinline: true, muted: true, preload: "metadata",
			loop: thumb, autoplay: thumb && !reduceMotion(), controls: !thumb,
			"aria-label": label ? `手話：${label}` : "手話の動画", "data-sign-key": key,
		});
		video.muted = true; // sign videos are silent; also lets the button clips play on their own
		return video;
	}
	if (media.image) return h("img", { class: cls, src: media.image, alt: media.alt ?? (label ? `手話：${label}` : ""), loading: "lazy", "data-sign-key": key });
	return null;
}

/** The space at the top of a page (added by app.js to pages without a hero banner). */
export function pageSignSlot(path, title) {
	return h("div", { class: "page-sign" }, signSlot(`page:#/${path}`, title));
}

/**
 * A sign-language GIF or video as the background of a button or banner (instead of a space inside it).
 * The file is listed under key in sign-media.js. Without one, el keeps its normal background; while
 * SHOW_EMPTY_SIGN_SPACES is on, hovering el shows the name to list it under. A dark layer keeps the text readable.
 */
export function signBackground(el, key) {
	el.dataset.signKey = key;
	const media = SIGN_MEDIA[key];
	if (!media || !(media.video || media.image)) {
		// A small hand in the corner, showing the name on hover (hidden from screen readers, so the button's
		// own text stays its name)
		if (SHOW_EMPTY_SIGN_SPACES) {
			el.classList.add("sign-bg-empty");
			el.append(h("span", { class: "sign-bg-key", "aria-hidden": "true", "data-no-furigana": "" }, icon("sign"), h("span", {}, key)));
		}
		return el;
	}
	el.classList.add("has-sign-bg");
	const still = reduceMotion() && media.still; // a still picture for people who turn off animations
	const bg = media.video && !still
		? h("video", { class: "sign-bg", src: media.video, poster: media.poster, muted: true, loop: true, playsinline: true, autoplay: !reduceMotion(), preload: "metadata", "aria-hidden": "true" })
		: h("img", { class: "sign-bg", src: still || media.image || media.poster, alt: "", "aria-hidden": "true" });
	if (bg.tagName === "VIDEO") bg.muted = true;
	el.prepend(bg, h("span", { class: "sign-bg-shade", "aria-hidden": "true" }));
	return el;
}
