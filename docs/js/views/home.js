// Top page, the 行政 / 子育て / 知りたい topic menus, their information pages, and ManoLink.

import { h, pageHeader } from "../ui.js";
import { DATA } from "../data.js";
import { searchBar } from "./search.js";
import { icon } from "../icons.js";
import { currentUser } from "../api.js";

/** Topic menus: button label, page heading and description (same as the app's pages). */
export const TOPICS = {
	gov: {
		data: DATA.government,
		items: [
			["Welfare", "福祉サービス", "福祉サービス", "暮らしを支える福祉サービスと、相談できるところ"],
			["InterpreterDispatch", "手話通訳者・要約筆記者の派遣", "手話通訳者・要約筆記者の派遣", "病院や役所などで、通訳や文字での情報保障を受けるには"],
			["DisabilityCertificate", "障害者手帳・資格（しかく）", "障害者手帳・資格（しかく）", "身体障害者手帳の申請と、手帳で受けられる支援"],
			["Procedures", "各種手続き", "各種手続き", "手続きの窓口と、オンラインでできる申請"],
			["AssistiveDevices", "補聴器・日常生活用具の支給", "補聴器・日常生活用具の支給", "補聴器や生活に必要な用具の費用の支援"],
			["DisabilityPension", "障害年金・手当", "障害年金・手当", "受け取れる年金と手当"],
		],
	},
	child: {
		data: DATA.childRaising,
		items: [
			["HearingChildSupport", "難聴者子供の子育てサポート", "難聴者子供の子育てサポート", "きこえに不安のある子どもと家族を支える検査やサービス"],
			["ParentReviews", "個人の口コミ・Deaf-Friendliness", "個人の口コミ・Deaf-Friendliness", "ほかの家族の体験を聞ける場所や、情報の集めかた"],
			["Communication", "コミュニケーションに関する意見", "コミュニケーションに関する意見", "手話、音声、補聴器・人工内耳など、子どもとのコミュニケーション"],
			["ChildPlaces", "保育園（ほいくえん）・病院・学校", "保育園（ほいくえん）・病院・学校", "子どもが通う場所と、そこで受けられる支援"],
		],
	},
	learn: {
		data: DATA.learning,
		intro: "何を知りたいですか？",
		items: [
			["SignLanguage", "手話を学ぶ", "手話を学ぶ", "番組、講習、検定など、手話を学ぶ方法"],
			["DeafCulture", "ろう文化・歴史", "ろう文化・歴史", "ろう者のことば・文化と、その歩み"],
			["HearingLoss", "きこえ・難聴について", "きこえ・難聴について", "きこえのしくみ、難聴の種類、検査や治療"],
			["RightsAndLaws", "権利と法律", "権利と法律", "差別の禁止、合理的配慮、手話と情報に関する法律"],
			["DeafChildRaising", "子育て", "きこえない・きこえにくい子の子育て", "早く気づいて、早く相談するために"],
		],
	},
};

// Category button: an icon on top, the name, and a circled arrow after it.
const category = (label, href, iconName) => h("a", { class: "btn category", href },
	icon(iconName),
	h("span", { class: "category-label" }, label, icon("arrowCircle")));

/** Top page (the app's EntryPage). */
export function homePage() {
	const tile = (label, href) => h("a", { class: "btn", href }, label);
	const signedIn = !!currentUser();
	return h("div", {},
		h("section", { class: "hero", "aria-labelledby": "hero-title" },
			h("div", { class: "hero-text" },
				h("img", { class: "hero-logo", src: "img/logo.png", alt: "", width: 72, height: 72 }),
				h("p", { id: "hero-title", class: "hero-title" }, "マノリンク"),
				h("p", { class: "hero-lead" }, "ろう者・難聴者のための情報サイト"),
				h("p", { class: "hero-sub" }, "行政・子育て・仕事・イベント・医療の情報と、困りごとの相談。")),
			searchBar("", { id: "hero-search", large: true })),
		h("p", { class: "center", style: "margin-top:20px" }, "何を知りたいですか？", h("br"), "近いカテゴリーを1つ選んでください"),
		h("div", { class: "tiles" },
			category("子育て・教育", "#/child", "family"), category("福祉・医療", "#/medicine", "medical"),
			category("仕事・キャリア", "#/career", "work"), category("イベント・体験", "#/events", "event"),
			category("学び", "#/learn", "book"), category("ニュース", "#/news", "news")),
		// Three columns: a banner, the four "決められない場合" buttons (2×2), and a community banner.
		// Below 1000px wide they stack: banner, buttons, banner.
		h("div", { class: "home-split" },
			h("section", { class: "side-hero", "aria-labelledby": "undecided-title" },
				icon("compass"),
				h("p", { id: "undecided-title", class: "side-hero-title" }, "決められない場合"),
				h("p", {}, "近いものを1つ選んでください")),
			h("div", { class: "tiles quad", "data-max-cols": 2, role: "group", "aria-labelledby": "undecided-title" },
				tile("知りたい", "#/learn"), tile("探している", "#/map"), tile("やってみたい", "#/events?category=experience"), tile("困っている", "#/trouble")),
			h("section", { class: "side-hero", "aria-labelledby": "community-title" },
				icon("community"),
				h("p", { id: "community-title", class: "side-hero-title" }, "仲間とつながろう"),
				h("p", {}, "同じ経験をした人と、情報や悩みを分かち合えます。"),
				// Signed in: straight to the 困っている community. Otherwise: create an account first.
				h("a", { class: "btn join", href: signedIn ? "#/trouble" : "#/signup" }, "コミュニティに参加する"))),
		// Narrow banner: explanation | three joined buttons | 誰かに相談する
		h("section", { class: "strip-hero", "aria-labelledby": "strip-title" },
			h("div", { class: "strip-text" },
				h("p", { id: "strip-title", class: "strip-title" }, "マノリンクでできること"),
				h("p", {}, "サービスの紹介を読んだり、イベントを探したり、病院や学校の口コミを確かめたりできます。（サンプルの説明文です）")),
			h("div", { class: "split-buttons", role: "group", "aria-label": "マノリンクでできること" },
				h("a", { href: "#/about" }, icon("info"), h("span", {}, "サービス紹介")),
				// Signed in: make an event. Not signed in: look at the events.
				signedIn
					? h("a", { href: "#/events/new" }, icon("event"), h("span", {}, "イベントを作る"))
					: h("a", { href: "#/events" }, icon("event"), h("span", {}, "イベントを見る")),
				h("a", { href: "#/reviews" }, icon("star"), h("span", {}, "口コミを見る"))),
			h("a", { class: "btn join strip-talk", href: "#/trouble" }, icon("help"), h("span", {}, "誰かに相談する"))));
}

/** 口コミ・評価: where the star ratings are (the 4 rated lists). */
export function reviewsPage() {
	return h("div", {},
		pageHeader("口コミ・評価", "みんなの評価を見たり、あなたの評価をつけたりできます"),
		h("div", { class: "tiles" },
			category("医療", "#/medicine", "medical"), category("学校", "#/school", "school"),
			category("イベント", "#/events", "event"), category("仕事", "#/career", "work")));
}

/** イベントを作る: not built yet. Signed-in people get here from the top page; others are asked to sign in. */
export function createEventPage() {
	const box = (...children) => h("div", { class: "section", style: "max-width:640px" }, h("div", { class: "card" }, ...children));
	if (!currentUser()) {
		return box(
			h("p", {}, "イベントを作るには、ログインしてください。"),
			h("p", {}, h("a", { class: "btn primary", href: "#/login" }, "ログイン"), " ", h("a", { class: "btn outline", href: "#/signup" }, "新規登録")));
	}
	return box(
		h("h2", { style: "margin-top:0" }, "イベントを作る"),
		h("p", {}, "イベントを作る機能は準備中です。"),
		h("p", {}, h("a", { href: "#/events" }, "今あるイベントを見る")));
}

/** 行政 / 子育て / 知りたい: a grid of topic buttons. */
export function topicMenuPage(group) {
	const t = TOPICS[group];
	return h("div", {},
		t.intro ? h("h2", { style: "margin:16px 20px 0;font-size:var(--fs-medium)" }, t.intro) : null,
		h("div", { class: "tiles" }, t.items.map(([key, label]) => h("a", { class: "btn", href: `#/${group}/${key}` }, label))));
}

/** One information list page: name, summary, source and a 詳しく見る link per entry. */
export function infoPage(group, key) {
	const t = TOPICS[group];
	const item = t?.items.find(([k]) => k === key);
	const entries = t?.data[key];
	if (!item || !entries) return h("p", { class: "empty", "data-title": "ページが見つかりません" }, "このページは見つかりませんでした。");
	const [, , heading, description] = item;
	return h("div", { "data-title": heading },
		pageHeader(heading, description),
		entries.length === 0 ? h("p", { class: "empty" }, "情報はまだありません") : null,
		entries.map((e) => h("article", { class: "card" },
			h("h3", {}, e.name),
			h("p", { style: "margin:4px 0" }, e.summary),
			h("div", { style: "display:flex;align-items:center;gap:10px" },
				h("span", { class: "muted", style: "flex:1" }, `出典：${e.source}`),
				h("a", { class: "btn", href: e.url, target: "_blank", rel: "noopener", "aria-label": `${e.name}について詳しく見る（新しいタブで開きます）` }, "詳しく見る ↗")))));
}

/** ManoLink (About). Its content is being written separately, as in the app. */
export function aboutPage() {
	return h("div", { class: "section" },
		h("h2", {}, "マノリンク（ManoLink）"),
		h("p", {}, "ろう者・難聴者のための情報サイトです。"),
		h("p", { class: "muted" }, "このページの内容は準備中です。"));
}
