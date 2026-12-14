// サイト内検索: the search bar (top page banner and the results page) and the results page (#/search?q=...).
// Searches everything the site has on board — pages, 行政 / 子育て / 学び information, events, work events,
// clinics and schools — plus 困っている questions on the server.

import { h, mount, statusBanner } from "../ui.js";
import { DATA } from "../data.js";
import { forum } from "../api.js";
import { TOPICS } from "./home.js";
import { icon } from "../icons.js";
import { jpDateTime } from "../ui.js";
import { PREFECTURES } from "../prefectures.js";

const PER_SECTION = 20;

/** Search box with a 検索 button. Submitting goes to the results page. */
export function searchBar(value = "", { id = "site-search", large = false } = {}) {
	const input = h("input", {
		id, type: "search", value, maxlength: 100, autocomplete: "off", enterkeyhint: "search",
		placeholder: "例：手話通訳、補聴器、子育て、イベント", "aria-label": "サイト内を検索",
	});
	return h("form", {
		class: `search-bar${large ? " large" : ""}`, role: "search",
		onsubmit: (e) => {
			e.preventDefault();
			const q = input.value.trim();
			if (!q) { input.focus(); return; }
			const target = `#/search?q=${encodeURIComponent(q)}`;
			if (location.hash === target) window.dispatchEvent(new HashChangeEvent("hashchange")); // same search again: refresh
			else location.hash = target;
		},
	},
		icon("search"), input,
		h("button", { class: "btn primary", type: "submit" }, "検索"));
}

// ---- Matching ----

/** Folds width (ＡＢＣ→abc), case and katakana→hiragana, so 「イベント」 finds 「いべんと」 and the other way round. */
export function fold(text) {
	return String(text ?? "").normalize("NFKC").toLowerCase().replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
}

/** Every word of the query (split on spaces) must appear somewhere in the item's text. */
function matcher(query) {
	const words = fold(query).split(/\s+/).filter(Boolean);
	return (...fields) => {
		const text = fold(fields.join(" "));
		return words.length > 0 && words.every((w) => text.includes(w));
	};
}

const PAGES = [
	["仕事", "#/map?type=career", "仕事 キャリア 就職 会社 企業 イベント"], ["行政", "#/gov", "行政 役所 手続き 福祉"],
	["子育て", "#/child", "子育て 子ども 家族"], ["学校", "#/map?type=school", "学校 先生 教育 評価"],
	["イベント", "#/map?type=event", "イベント 交流会 体験 手話"], ["地図で探す", "#/map", "地図 マップ 場所 探す"],
	["医療", "#/map?type=clinic", "医療 病院 クリニック 歯科 医者 評価"], ["ニュース", "#/news", "ニュース お知らせ 公式"],
	["困っている", "#/trouble", "困っている 相談 質問 差別 バリア"], ["学び", "#/learn", "学び 知りたい 学ぶ"],
	["コミュニティ（意見・話題）", "#/community", "コミュニティ 意見 話題 話し合い ろう文化 未来 予想 提案 アイデア"],
	["ライフイベントから探す", "#/life", "ライフイベント できごと 出産 子ども 生まれた 病院 仕事 引っ越し 転入 役所 手続き 入学 学校 災害 防災"],
	["アクセシビリティ方針", "#/policy/accessibility", "アクセシビリティ ふりがな 読みやすさ"], ["プライバシーポリシー", "#/policy/privacy", "プライバシー 個人情報"],
	["利用規約", "#/policy/terms", "利用規約 ルール"], ["お問い合わせ", "#/policy/contact", "お問い合わせ 連絡"],
	["医療（病院・薬局で使う言葉）", "#/medical", "医療 病院 薬局 薬 言葉 痛み 飲み方 種類 副作用 注意"],
	["福祉（都道府県から探す）", "#/welfare", "福祉 障害福祉 福祉サービス 都道府県 手帳 補聴器 手当"],
	// Each prefecture's 行政 page (found by its name, short name or capital)
	...PREFECTURES.map((p) => [`${p.name}の行政情報`, `#/gov/pref/${p.slug}`, `${p.name} ${p.short} ${p.capital} 行政 都道府県 県庁`]),
];
const GROUP_NAMES = { gov: "行政", child: "子育て", learn: "学び" };

// ---- Results page ----

export function searchPage(query) {
	const q = (query ?? "").trim();
	const page = h("div", { "data-title": q ? `「${q}」の検索結果` : "検索" },
		h("div", { class: "section search-top" }, searchBar(q, { id: "search-again" })));
	if (!q) {
		page.append(h("p", { class: "empty" }, "探したいことばを入力してください。"));
		return page;
	}

	const match = matcher(q);
	const sections = [];
	const section = (title, items, render) => { if (items.length) sections.push({ title, items, render }); };

	// Pages and topic menus
	const pages = [
		...PAGES.filter(([label, , words]) => match(label, words)).map(([label, href]) => ({ label, href, note: "" })),
		...Object.entries(TOPICS).flatMap(([group, t]) => t.items
			.filter(([, label, heading, description]) => match(label, heading, description))
			.map(([key, label, , description]) => ({ label, href: `#/${group}/${key}`, note: `${GROUP_NAMES[group]}　${description}` }))),
	];
	section("ページ", pages, (p) => h("a", { class: "result", href: p.href }, h("strong", {}, p.label), p.note ? h("span", { class: "muted small" }, p.note) : null));

	// 行政 / 子育て / 学び information entries
	const lists = { gov: DATA.government, child: DATA.childRaising, learn: DATA.learning };
	const info = Object.entries(lists).flatMap(([group, byKey]) => Object.entries(byKey).flatMap(([key, entries]) => {
		const topic = TOPICS[group].items.find(([k]) => k === key);
		return entries.filter((e) => match(e.name, e.summary, e.source, topic?.[1]))
			.map((e) => ({ ...e, where: `${GROUP_NAMES[group]} ＞ ${topic?.[1] ?? key}`, href: `#/${group}/${key}` }));
	}));
	section("情報", info, (e) => h("div", { class: "result" },
		h("a", { href: e.href }, h("strong", {}, e.name)),
		h("span", { class: "small" }, e.summary),
		h("span", { class: "muted small" }, `${e.where}　出典：${e.source}`)));

	// Events and work events
	const catLabel = Object.fromEntries([...DATA.eventCategories, ...DATA.careerCategories].map((c) => [c.key, c.label]));
	const events = [
		...DATA.events.map((e) => ({ ...e, page: "event", kind: "イベント" })),
		...DATA.careerEvents.map((e) => ({ ...e, page: "career", kind: "仕事" })),
	].filter((e) => match(e.title, e.organizer, e.venue, e.prefecture, e.address, e.kind, e.hasInterpreter ? "手話通訳" : "", ...e.categories.map((c) => catLabel[c])));
	section("イベント・仕事", events, (e) => h("a", { class: "result", href: `#/map?type=${e.page}&select=${encodeURIComponent(e.id)}` },
		h("strong", {}, e.title),
		h("span", { class: "small" }, `${jpDateTime(e.startsAt)}　${e.venue ? e.venue + "（" + e.prefecture + "）" : e.prefecture}`),
		h("span", { class: "muted small" }, `${e.kind}　${e.organizer}`)));

	// Clinics and schools
	const clinics = DATA.clinics.filter((c) => match(c.name, c.doctor, c.location, "医療 病院"));
	section("医療", clinics, (c) => h("a", { class: "result", href: `#/map?type=clinic&select=${encodeURIComponent(c.id)}` }, h("strong", {}, c.name), h("span", { class: "muted small" }, `${c.doctor}　${c.location}`)));
	const schools = DATA.schools.filter((s) => match(s.name, s.teachers, s.prefecture, s.address, "学校"));
	section("学校", schools, (s) => h("a", { class: "result", href: `#/map?type=school&select=${encodeURIComponent(s.id)}` }, h("strong", {}, s.name), h("span", { class: "muted small" }, `${s.teachers}　${s.prefecture}${s.address ?? ""}`)));

	const total = sections.reduce((n, s) => n + s.items.length, 0);
	page.append(h("p", { class: "section result-count", "aria-live": "polite" }, total ? `「${q}」に関係する情報が ${total}件 見つかりました。` : `「${q}」に関係する情報は見つかりませんでした。ことばを変えて探してみてください。`));
	for (const s of sections) {
		page.append(h("section", { class: "section results" },
			h("h2", {}, `${s.title}（${s.items.length}件）`),
			s.items.slice(0, PER_SECTION).map(s.render),
			s.items.length > PER_SECTION ? h("p", { class: "muted small" }, `ほか ${s.items.length - PER_SECTION}件`) : null));
	}

	// 困っている questions (from the server)
	const status = statusBanner();
	const forumList = h("div", {}, h("p", { class: "muted small" }, "読み込み中…"));
	page.append(h("section", { class: "section results" }, h("h2", {}, "困っている の質問"), status, forumList));
	forum.list({ search: q, sort: "new" }).then((qs) => {
		mount(forumList,
			qs.length ? qs.slice(0, 5).map((x) => h("a", { class: "result", href: `#/trouble/q/${x.id}` },
				h("strong", {}, x.title), h("span", { class: "small" }, x.excerpt),
				h("span", { class: "muted small" }, x.answerCount ? `回答 ${x.answerCount}件` : "回答はまだありません")))
				: h("p", { class: "muted small" }, "関係する質問はありません。"),
			h("p", {}, h("a", { href: `#/trouble?q=${encodeURIComponent(q)}` }, qs.length > 5 ? `「困っている」で全部見る（${qs.length}${qs.length >= 30 ? "件以上" : "件"}）` : "「困っている」で探す・質問する")));
	}).catch(() => { mount(forumList); status.show("質問を読み込めませんでした。インターネット接続を確認してください。"); });

	return page;
}
