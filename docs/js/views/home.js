// Landing pages (top page, 子育て, 行政, 学び, 口コミ・評価), their information pages, and ManoLink.

import { h, mount, pageHeader } from "../ui.js";
import { DATA } from "../data.js";
import { heroBanner, categoryGrid, categoryButton, splitRow, stripBanner } from "./layout.js";
import { currentUser } from "../api.js";
import { listFilter, optionsFrom } from "./filters.js";
import { prefectureMapCard } from "./pref-map.js";
import { LIFE_EVENTS } from "./life.js";
import { signSlot } from "./sign.js";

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
			["子育て・教育", "#/child", "family"], ["福祉", "#/welfare", "welfare"], ["医療", "#/medical", "medical"],
			["仕事・キャリア", "#/map?type=career", "work"],
			["イベント・体験", "#/map?type=event", "event"], ["学び", "#/learn", "book"], ["ニュース", "#/news", "news"],
		], ["何を知りたいですか？", "近いカテゴリーを1つ選んでください"]),
		// ライフイベントから探す: start from what is happening (a baby, a move, a hospital visit…)
		h("section", { class: "life-band", "aria-labelledby": "life-band-title" },
			h("h2", { id: "life-band-title" }, "できごとから探す"),
			h("div", { class: "chip-links" },
				LIFE_EVENTS.map((e) => h("a", { class: "chip-link", href: `#/life/${e.key}` }, e.title)),
				h("a", { class: "chip-link more", href: "#/life" }, "すべて見る →"))),
		splitRow({
			left: { id: "undecided-title", iconName: "compass", title: "決められない場合", text: "近いものを1つ選んでください" },
			tiles: [["知りたい", "#/learn"], ["探している", "#/map"], ["やってみたい", "#/map?type=event&category=experience"], ["困っている", "#/trouble"]],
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
				signedIn ? ["イベントを作る", "#/events/new", "event"] : ["イベントを見る", "#/map?type=event", "event"],
				["口コミを見る", "#/reviews", "star"],
			],
			talk: ["誰かに相談する", "#/trouble", "help"],
		}));
}

/** 子育て: the same design as the top page, for families of deaf and hard-of-hearing children. */
export function childPage() {
	const topicIcons = { HearingChildSupport: "ear", ParentReviews: "star", Communication: "chat", ChildPlaces: "school" };
	return h("div", {},
		heroBanner({ id: "child-hero-title", iconName: "family", title: "子育て", lead: "きこえない・きこえにくい子どもと家族のために",
			sub: "検査や支援、コミュニケーション、通う場所の情報をまとめています。", searchId: "child-search" }),
		categoryGrid(TOPICS.child.items.map(([key, label]) => [label, `#/child/${key}`, topicIcons[key] ?? "family"]),
			["知りたいことを選んでください"]),
		splitRow({
			left: { id: "child-start-title", iconName: "compass", title: "はじめての方へ",
				text: "お子さんのきこえが気になったら、まず「難聴者子供の子育てサポート」から読んでみてください。" },
			tiles: [["子育てを学ぶ", "#/learn/DeafChildRaising"], ["学校を探す", "#/map?type=school"], ["病院を探す", "#/map?type=clinic"], ["親子で体験", "#/map?type=event&category=experience"]],
			right: { id: "child-community-title", iconName: "community", title: "親どうしでつながろう", text: "同じ立場の家族と、経験や悩みを分かち合えます。",
				button: joinButton() },
		}),
		stripBanner({
			id: "child-strip-title", title: "子育てのヒント",
			text: "手話や補聴器、学校えらびなど、ほかの家族の経験も参考にしてみましょう。（サンプルの説明文です）",
			buttons: [["子育てを学ぶ", "#/learn/DeafChildRaising", "book"], ["学校の口コミ", "#/map?type=school", "school"], ["口コミを見る", "#/reviews", "star"]],
			talk: ["誰かに相談する", "#/trouble", "help"],
		}));
}

// "Join" button in the community banners: sign up first if not signed in.
const joinButton = () => ["コミュニティに参加する", currentUser() ? "#/trouble" : "#/signup"];

/** Topic buttons for 行政 / 学び, with an icon each. */
const topicButtons = (group, icons) => TOPICS[group].items.map(([key, label]) => [label, `#/${group}/${key}`, icons[key]]);

/** 行政: the landing design, with the six 行政 topics. */
export function govPage() {
	return h("div", {},
		// The hero banner with the prefecture map to its right (below it on narrow screens)
		h("div", { class: "hero-split" },
			heroBanner({ id: "gov-hero-title", iconName: "government", title: "行政", lead: "役所の手続きと、使える支援・制度",
				sub: "福祉サービス、手話通訳の派遣、障害者手帳、補聴器の支給、年金や手当など。", searchId: "gov-search" }),
			prefectureMapCard()),
		categoryGrid(topicButtons("gov", { Welfare: "welfare", InterpreterDispatch: "chat", DisabilityCertificate: "card",
			Procedures: "document", AssistiveDevices: "ear", DisabilityPension: "yen" }), ["知りたいことを選んでください"]),
		splitRow({
			left: { id: "gov-start-title", iconName: "compass", title: "はじめての方へ",
				text: "どこに相談すればよいか迷ったら、まず市区町村の障害福祉の窓口へ。「福祉サービス」から読んでみてください。" },
			tiles: [["福祉サービス", "#/gov/Welfare"], ["手続きの窓口", "#/gov/Procedures"], ["通訳を頼む", "#/gov/InterpreterDispatch"], ["権利と法律", "#/learn/RightsAndLaws"]],
			right: { id: "gov-community-title", iconName: "community", title: "経験を聞いてみよう",
				text: "手続きでつまずいたことや、うまくいった方法を分かち合えます。", button: joinButton() },
		}),
		stripBanner({
			id: "gov-strip-title", title: "手続きのヒント",
			text: "申請に必要な書類や、窓口で通訳をお願いする方法を、前もって確かめておくと安心です。（サンプルの説明文です）",
			buttons: [["障害者手帳", "#/gov/DisabilityCertificate", "card"], ["補聴器の支給", "#/gov/AssistiveDevices", "ear"], ["年金・手当", "#/gov/DisabilityPension", "yen"]],
			talk: ["誰かに相談する", "#/trouble", "help"],
		}));
}

/** 学び (知りたい): the landing design, with the five 学び topics. */
export function learnPage() {
	return h("div", {},
		heroBanner({ id: "learn-hero-title", iconName: "book", title: "学び", lead: "手話、ろう文化、きこえ、権利を知る",
			sub: "番組や講座、ろう者の歴史、難聴のしくみ、法律と制度、子育てについて。", searchId: "learn-search" }),
		categoryGrid(topicButtons("learn", { SignLanguage: "chat", DeafCulture: "book", HearingLoss: "ear",
			RightsAndLaws: "document", DeafChildRaising: "family" }), ["何を知りたいですか？"]),
		splitRow({
			left: { id: "learn-start-title", iconName: "compass", title: "はじめての方へ",
				text: "まずは「手話を学ぶ」から。身近なあいさつから始められます。" },
			tiles: [["手話を学ぶ", "#/learn/SignLanguage"], ["手話イベント", "#/map?type=event&category=sign-language"], ["文化ワークショップ", "#/map?type=event&category=cultural"], ["ニュース", "#/news"]],
			right: { id: "learn-community-title", iconName: "community", title: "一緒に学ぼう",
				text: "学んでいる仲間と、教材や講座の情報を交換できます。", button: joinButton() },
		}),
		stripBanner({
			id: "learn-strip-title", title: "学びのヒント",
			text: "少しずつでも、毎日ふれることが上達の近道です。（サンプルの説明文です）",
			buttons: [["ろう文化・歴史", "#/learn/DeafCulture", "book"], ["きこえ・難聴", "#/learn/HearingLoss", "ear"], ["権利と法律", "#/learn/RightsAndLaws", "document"]],
			talk: ["誰かに相談する", "#/trouble", "help"],
		}));
}

/** 口コミ・評価: the landing design, leading to the four rated lists. */
export function reviewsPage() {
	const signedIn = !!currentUser();
	return h("div", {},
		heroBanner({ id: "reviews-hero-title", iconName: "star", title: "口コミ・評価", lead: "みんなの評価で、ろう者にやさしい場所を探す",
			sub: "病院・学校・イベント・仕事の評価を見たり、あなたの評価をつけたりできます。", searchId: "reviews-search" }),
		categoryGrid([["医療", "#/map?type=clinic", "medical"], ["学校", "#/map?type=school", "school"], ["イベント", "#/map?type=event", "event"], ["仕事", "#/map?type=career", "work"]],
			["評価を見たい場所を選んでください"]),
		splitRow({
			left: { id: "reviews-howto-title", iconName: "star", title: "評価のつけかた",
				text: "★をタップすると評価できます。同じ★をもう一度タップすると取り消せます。" },
			tiles: [["地図で探す", "#/map"], ["手話イベント", "#/map?type=event&category=sign-language"], ["交流会", "#/map?type=event&category=social"], ["体験", "#/map?type=event&category=experience"]],
			right: { id: "reviews-account-title", iconName: "community", title: "あなたの声を届けよう",
				text: "評価はだれが付けたかわからないように集計しています。ログインすると、ほかの端末でも同じ評価を使えます。",
				button: signedIn ? ["アカウントを見る", "#/account"] : ["新規登録する", "#/signup"] },
		}),
		stripBanner({
			id: "reviews-strip-title", title: "口コミについて",
			text: "実際に行った人の評価が集まるほど、ほかの人の役に立ちます。（サンプルの説明文です）",
			buttons: [["病院の評価", "#/map?type=clinic", "medical"], ["学校の評価", "#/map?type=school", "school"], ["イベントの評価", "#/map?type=event", "event"]],
			talk: ["誰かに相談する", "#/trouble", "help"],
		}));
}

/** One information list page: name, summary, source and a 詳しく見る link per entry. */
export function infoPage(group, key) {
	const t = TOPICS[group];
	const item = t?.items.find(([k]) => k === key);
	const entries = t?.data[key];
	if (!item || !entries) return h("p", { class: "empty", "data-title": "ページが見つかりません" }, "このページは見つかりませんでした。");
	const [, , heading, description] = item;
	const list = h("div", {});
	const filter = listFilter({
		name: heading, placeholder: "キーワードで絞り込む",
		groups: [{ key: "source", title: "出典", multi: true, options: optionsFrom(entries, (e) => e.source) }],
		onChange: () => {
			const shown = entries.filter((e) => filter.keywordMatches(e.name, e.summary, e.source) &&
				(filter.state.source.size === 0 || filter.state.source.has(e.source)));
			filter.report(entries.length, shown.length);
			mount(list, shown.length ? shown.map(infoCard) : h("p", { class: "empty" }, entries.length ? "条件に合う情報はありません" : "情報はまだありません"));
		},
	});
	return h("div", { "data-title": heading }, pageHeader(heading, description), filter.el, list);
}

const infoCard = (e) => h("article", { class: "card with-sign" },
	signSlot(`text:info.${e.name}`, e.name, "side"),
	h("h3", {}, e.name),
	h("p", { style: "margin:4px 0" }, e.summary),
	h("div", { style: "display:flex;align-items:center;gap:10px" },
		h("span", { class: "muted", style: "flex:1" }, `出典：${e.source}`),
		h("a", { class: "btn", href: e.url, target: "_blank", rel: "noopener", "aria-label": `${e.name}について詳しく見る（新しいタブで開きます）` }, "詳しく見る ↗")));

/** ManoLink (About). Its content is being written separately, as in the app. */
export function aboutPage() {
	return h("div", { class: "section" },
		h("h2", {}, "マノリンク（ManoLink）"),
		h("p", {}, "ろう者・難聴者のための情報サイトです。"),
		h("p", { class: "muted" }, "このページの内容は準備中です。"));
}
