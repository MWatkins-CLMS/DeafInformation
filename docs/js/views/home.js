// Top page, the 子育て page, the 行政 / 知りたい topic menus, their information pages, and ManoLink.

import { h, pageHeader } from "../ui.js";
import { DATA } from "../data.js";
import { heroBanner, categoryGrid, categoryButton, splitRow, stripBanner } from "./layout.js";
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

/** Top page (the app's EntryPage). */
export function homePage() {
	const signedIn = !!currentUser();
	return h("div", {},
		heroBanner({ id: "hero-title", logo: true, title: "マノリンク", lead: "ろう者・難聴者のための情報サイト",
			sub: "行政・子育て・仕事・イベント・医療の情報と、困りごとの相談。", searchId: "hero-search" }),
		categoryGrid([
			["子育て・教育", "#/child", "family"], ["福祉・医療", "#/medicine", "medical"], ["仕事・キャリア", "#/career", "work"],
			["イベント・体験", "#/events", "event"], ["学び", "#/learn", "book"], ["ニュース", "#/news", "news"],
		], ["何を知りたいですか？", "近いカテゴリーを1つ選んでください"]),
		splitRow({
			left: { id: "undecided-title", iconName: "compass", title: "決められない場合", text: "近いものを1つ選んでください" },
			tiles: [["知りたい", "#/learn"], ["探している", "#/map"], ["やってみたい", "#/events?category=experience"], ["困っている", "#/trouble"]],
			// Signed in: straight to the 困っている community. Otherwise: create an account first.
			right: { id: "community-title", iconName: "community", title: "仲間とつながろう", text: "同じ経験をした人と、情報や悩みを分かち合えます。",
				button: ["コミュニティに参加する", signedIn ? "#/trouble" : "#/signup"] },
		}),
		stripBanner({
			id: "strip-title", title: "マノリンクでできること",
			text: "サービスの紹介を読んだり、イベントを探したり、病院や学校の口コミを確かめたりできます。（サンプルの説明文です）",
			buttons: [
				["サービス紹介", "#/about", "info"],
				// Signed in: make an event. Not signed in: look at the events.
				signedIn ? ["イベントを作る", "#/events/new", "event"] : ["イベントを見る", "#/events", "event"],
				["口コミを見る", "#/reviews", "star"],
			],
			talk: ["誰かに相談する", "#/trouble", "help"],
		}));
}

/** 子育て: the same design as the top page, for families of deaf and hard-of-hearing children. */
export function childPage() {
	const signedIn = !!currentUser();
	const topicIcons = { HearingChildSupport: "ear", ParentReviews: "star", Communication: "chat", ChildPlaces: "school" };
	return h("div", {},
		heroBanner({ id: "child-hero-title", iconName: "family", title: "子育て", lead: "きこえない・きこえにくい子どもと家族のために",
			sub: "検査や支援、コミュニケーション、通う場所の情報をまとめています。", searchId: "child-search" }),
		categoryGrid(TOPICS.child.items.map(([key, label]) => [label, `#/child/${key}`, topicIcons[key] ?? "family"]),
			["知りたいことを選んでください"]),
		splitRow({
			left: { id: "child-start-title", iconName: "compass", title: "はじめての方へ",
				text: "お子さんのきこえが気になったら、まず「難聴者子供の子育てサポート」から読んでみてください。" },
			tiles: [["子育てを学ぶ", "#/learn/DeafChildRaising"], ["学校を探す", "#/school"], ["病院を探す", "#/medicine"], ["親子で体験", "#/events?category=experience"]],
			right: { id: "child-community-title", iconName: "community", title: "親どうしでつながろう", text: "同じ立場の家族と、経験や悩みを分かち合えます。",
				button: ["コミュニティに参加する", signedIn ? "#/trouble" : "#/signup"] },
		}),
		stripBanner({
			id: "child-strip-title", title: "子育てのヒント",
			text: "手話や補聴器、学校えらびなど、ほかの家族の経験も参考にしてみましょう。（サンプルの説明文です）",
			buttons: [["子育てを学ぶ", "#/learn/DeafChildRaising", "book"], ["学校の口コミ", "#/school", "school"], ["口コミを見る", "#/reviews", "star"]],
			talk: ["誰かに相談する", "#/trouble", "help"],
		}));
}

/** 口コミ・評価: where the star ratings are (the 4 rated lists). */
export function reviewsPage() {
	return h("div", {},
		pageHeader("口コミ・評価", "みんなの評価を見たり、あなたの評価をつけたりできます"),
		h("div", { class: "tiles" }, [["医療", "#/medicine", "medical"], ["学校", "#/school", "school"],
			["イベント", "#/events", "event"], ["仕事", "#/career", "work"]].map(categoryButton)));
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
