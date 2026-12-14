// ライフイベントから探す (#/life): start from what is happening in your life — a baby, a hospital visit, a job,
// a move — and get the steps in order, each linking to the pages of this site that help with it.
// Like 渋谷区's くらしのできごとから調べる. General guidance; local details are on the prefecture pages.

import { h, pageHeader } from "../ui.js";
import { icon } from "../icons.js";
import { heroBanner, categoryGrid } from "./layout.js";
import { prefectureSelect } from "./pref-map.js";
import { signSlot } from "./sign.js";

const welfarePage = (p) => `#/gov/pref/${p.slug}/welfare`;

/** The life events: key, title, icon, lead, and steps [title, text, links [[label, href]]]. pref: show the 都道府県 picker. */
export const LIFE_EVENTS = [
	{
		key: "baby", title: "子どもが生まれた", icon: "family", pref: true,
		lead: "出生の届け出から、きこえの検査、子育ての支援まで",
		steps: [
			["出生届を出す", "生まれた日を含めて14日以内に、市区町村の窓口に出します。窓口では、手話通訳や筆談を頼めます。", [["手話通訳の派遣", "#/gov/InterpreterDispatch"]]],
			["きこえの検査（新生児聴覚スクリーニング）", "多くの病院で、生まれてすぐに赤ちゃんのきこえを調べます。「要再検査」と言われたら、早めに耳鼻科で詳しい検査を受けましょう。", [["きこえについて", "#/learn/HearingLoss"], ["病院を探す", "#/map?type=clinic"]]],
			["きこえに心配があるとき", "早く気づいて、早く相談することが大切です。療育や支援の場所、ほかの家族の体験も参考にしてください。", [["難聴の子の子育てサポート", "#/child/HearingChildSupport"], ["きこえない子の子育て", "#/learn/DeafChildRaising"]]],
			["手当と子育ての支援", "児童手当などは、市区町村に申請します。子育ての情報や、保育園・学校の支援もまとめています。", [["子育て", "#/child"], ["保育園・病院・学校", "#/child/ChildPlaces"]]],
		],
	},
	{
		key: "hospital", title: "病院に行く", icon: "medical", pref: true,
		lead: "病院を探して、伝えることを準備して、通訳を頼む",
		steps: [
			["病院を探す", "地図で病院を探して、ほかの人の評価も見られます。", [["病院を地図で探す", "#/map?type=clinic"]]],
			["伝えたいことを準備する", "痛みのようすや、薬についての言葉を調べて、見せるリストにまとめておけます。", [["病院・薬局の言葉", "#/medical"], ["伝えたいことを見せる", "#/medical/show"]]],
			["手話通訳・要約筆記を頼む", "病院にも、市区町村から通訳者を派遣してもらえます。予約が決まったら、早めに申し込みましょう。", [["手話通訳の派遣", "#/gov/InterpreterDispatch"]]],
			["予約や連絡は", "電話の代わりに、電話リレーサービスや、病院のネット予約・メール・FAXを使えます。", [["福祉サービス", "#/gov/Welfare"]]],
			["薬をもらったら", "飲み方や注意することの言葉を確認しましょう。", [["薬の飲み方", "#/medical/howto"], ["注意すること", "#/medical/caution"]]],
			["医療費の助成", "障害のある人の医療費を助成する制度があります。内容は都道府県や市区町村によって違います。", []],
		],
	},
	{
		key: "work", title: "仕事を探す・働く", icon: "work",
		lead: "仕事の探し方、働くための支援、職場での配慮",
		steps: [
			["相談する", "ハローワークには、障害のある人のための専門の窓口があります。就労移行支援など、働くための福祉サービスもあります。", [["福祉サービス", "#/gov/Welfare"]]],
			["説明会・面接会に行く", "就職面接会や職場見学会を地図から探せます。", [["仕事のイベント", "#/map?type=career"]]],
			["面接に通訳を頼む", "面接や研修に、手話通訳者を頼めることがあります。", [["手話通訳の派遣", "#/gov/InterpreterDispatch"]]],
			["職場での配慮（合理的配慮）", "会議の文字化や、連絡を文字ですることなど、働きやすくするための配慮を会社に求めることができます。", [["権利と法律", "#/learn/RightsAndLaws"]]],
			["困ったとき", "職場で困ったことを、同じ経験をした人に相談できます。", [["困っている", "#/trouble"]]],
		],
	},
	{
		key: "move", title: "引っ越した", icon: "home", pref: true,
		lead: "住所の届け出と、手帳・福祉サービスの手続き",
		steps: [
			["転出・転入の届け出", "前の市区町村に転出届を出し、新しい市区町村には住み始めてから14日以内に転入届を出します。", [["各種手続き", "#/gov/Procedures"]]],
			["障害者手帳の住所を変える", "新しい市区町村の窓口で、手帳の住所変更をします。", [["障害者手帳", "#/gov/DisabilityCertificate"]]],
			["福祉サービス・手当の手続き", "市区町村が変わると、サービスや手当の申請をし直す必要があることがあります。前の市区町村にも確認しましょう。", [["福祉サービス", "#/gov/Welfare"], ["年金・手当", "#/gov/DisabilityPension"]]],
			["新しい地域を知る", "新しい都道府県の福祉の案内、近くの病院・学校・イベントを見られます。", [["地図で探す", "#/map"]]],
		],
	},
	{
		key: "office", title: "役所で手続き", icon: "document", pref: true,
		lead: "窓口に行く前の準備と、オンラインでできること",
		steps: [
			["行く前に確かめる", "持ち物、受付時間、予約が必要かを、市区町村の公式サイトで確かめておきましょう。", [["各種手続き", "#/gov/Procedures"]]],
			["通訳・筆談を頼む", "窓口での手話通訳は、事前に申し込めます。筆談を頼むこともできます。", [["手話通訳の派遣", "#/gov/InterpreterDispatch"]]],
			["オンラインで申請する", "マイナンバーカードがあれば、マイナポータルからできる手続きもあります。", [["各種手続き", "#/gov/Procedures"]]],
			["よくある手続き", "障害者手帳、補聴器の支給、年金や手当など。", [["障害者手帳", "#/gov/DisabilityCertificate"], ["補聴器・日常生活用具", "#/gov/AssistiveDevices"], ["年金・手当", "#/gov/DisabilityPension"]]],
		],
	},
	{
		key: "school", title: "入学・学校", icon: "school",
		lead: "学校の選び方、就学相談、学校での支援",
		steps: [
			["就学相談", "小学校などに入る前に、市区町村の教育委員会で、学ぶ場所や必要な支援について相談できます。", [["保育園・病院・学校", "#/child/ChildPlaces"]]],
			["学校を探す", "学校を地図で探して、評価も見られます。", [["学校を地図で探す", "#/map?type=school"]]],
			["学校での情報保障", "ノートテイクや文字通訳など、授業をわかるようにするための配慮を学校に求めることができます。", [["権利と法律", "#/learn/RightsAndLaws"]]],
			["補聴器と機器", "補聴器や、先生の声を届ける機器の支援があります。", [["補聴器・日常生活用具", "#/gov/AssistiveDevices"]]],
		],
	},
	{
		key: "disaster", title: "災害にそなえる", icon: "warning", pref: true,
		lead: "情報の受け取り方、緊急の連絡、避難所で",
		steps: [
			["情報を受け取る", "市区町村の防災メールやアプリに登録しておくと、文字で知らせが届きます。", []],
			["緊急の通報（110番・119番）", "電話リレーサービスを使うと、手話や文字で110番・119番に通報できます。地域によっては、メールやアプリで119番通報できる「NET119」にも登録できます。", [["福祉サービス", "#/gov/Welfare"]]],
			["光や振動で知らせる機器", "火災警報器やインターホンを光や振動で知らせる機器は、日常生活用具として支給を受けられることがあります。", [["補聴器・日常生活用具", "#/gov/AssistiveDevices"]]],
			["避難所で", "きこえないことを周りに伝えるカードやヘルプマークを、ふだんから持っておくと安心です。", []],
		],
	},
];

/** #/life: the life events as buttons. */
export function lifePage() {
	return h("div", { "data-title": "ライフイベントから探す" },
		heroBanner({
			id: "life-hero-title", iconName: "compass", title: "ライフイベントから探す", lead: "いま、どんなことがありましたか？",
			sub: "できごとを選ぶと、することの順番と、役に立つページをまとめて見られます。", searchId: "life-search",
		}),
		categoryGrid(LIFE_EVENTS.map((e) => [e.title, `#/life/${e.key}`, e.icon]), ["できごとを選んでください"]));
}

/** #/life/<key>: one life event — numbered steps with links. */
export function lifeEventPage(key) {
	const e = LIFE_EVENTS.find((x) => x.key === key);
	if (!e) return h("p", { class: "empty", "data-title": "ページが見つかりません" }, "このページは見つかりませんでした。");
	const others = LIFE_EVENTS.filter((x) => x !== e);
	return h("div", { "data-title": e.title },
		h("div", { class: "page-header" }, h("h2", {}, icon(e.icon), " ", e.title), h("p", {}, e.lead)),
		h("div", { class: "section life-page" },
			h("p", { class: "small muted" }, "全国共通の一般的な案内です。くわしいことは、お住まいの市区町村や都道府県で確認してください。"),
			h("ol", { class: "life-steps" }, e.steps.map(([title, text, links], i) => h("li", { class: "card life-step with-sign" },
				signSlot(`text:life.${e.key}.${i + 1}`, title, "side"),
				h("h3", {}, title),
				h("p", {}, text),
				links.length ? h("div", { class: "chip-links" }, links.map(([label, href]) => h("a", { class: "chip-link", href }, label, " →"))) : null))),
			e.pref ? h("section", { class: "card life-pref" },
				h("h3", {}, "お住まいの都道府県の福祉"),
				h("p", { class: "small" }, "都道府県を選ぶと、その都道府県の福祉の案内と公式サイトを開きます。"),
				prefectureSelect(null, `life-pref-${e.key}`, welfarePage)) : null,
			h("nav", { class: "life-others", "aria-label": "ほかのできごと" },
				h("h3", {}, "ほかのできごと"),
				h("div", { class: "chip-links" },
					h("a", { class: "chip-link", href: "#/life" }, "← 一覧"),
					others.map((x) => h("a", { class: "chip-link", href: `#/life/${x.key}` }, x.title))))));
}
