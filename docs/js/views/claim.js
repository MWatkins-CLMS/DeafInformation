// 公式プロフィール: the hospital, school or organiser behind a place claims its profile and is verified.
//   #/place/<id>/claim   the claimant's page: who you are → code on your website → ManoLink staff check → verified
//   #/staff              for ManoLink staff: approve, reject or revoke
// The server (ratings-api/src/claims.ts) makes every decision; these pages only show and send.

import { h, mount, statusBanner, pageHeader, jpDate } from "../ui.js";
import { claims, currentUser } from "../api.js";
import { findPlace, placeHref } from "./place.js";
import { staffNav } from "./staff.js";

const STATUS = {
	code: "手続きの途中", review: "マノリンクが確認しています", approved: "✓ 公式（確認済み）", rejected: "確認できませんでした", revoked: "公式の表示が取り消されました",
};
export const claimHref = (id) => `${placeHref(id)}/claim`;

const siteLink = (url) => h("a", { href: url, target: "_blank", rel: "noopener noreferrer nofollow", "data-no-furigana": "" }, url, " ↗");
const asText = (s) => h("span", { "data-no-furigana": "" }, s);

/** #/place/<id>/claim */
export async function claimPage(id) {
	const p = await findPlace(id);
	if (!p) return h("p", { class: "empty", "data-title": "見つかりません" }, "この場所は見つかりませんでした。");
	const status = statusBanner();
	const body = h("div", {}, h("p", { class: "muted" }, "読み込んでいます…"));
	const page = h("div", { "data-title": `公式プロフィール：${p.name}` },
		pageHeader("公式プロフィールの手続き", p.name),
		h("div", { class: "section claim-page" },
			h("a", { class: "small", href: placeHref(id) }, `← ${p.name}`),
			h("p", {}, "この病院・学校・団体・会社の方は、本人確認をすると、このページを公式プロフィールにできます。"),
			h("ul", {},
				h("li", {}, "名前の横に「✓ 公式」と表示されます。"),
				h("li", {}, "公式メッセージをのせられます。"),
				h("li", {}, "口コミに返信できます。（口コミを消したり、評価を変えたりすることはできません）")),
			body, status));

	/** Runs a request with the button off, then shows the claim it returns. */
	async function run(button, job) {
		button.disabled = true;
		status.show(null);
		try { draw(await job()); } catch (e) { status.show(e.message); } finally { button.disabled = false; }
	}
	const button = (label, job, cls = "btn primary") => {
		const b = h("button", { class: cls, type: "button", onclick: () => run(b, job) }, label);
		return b;
	};
	const withdraw = (c, label) => button(label, async () => {
		const ask = c.status === "approved" ? "公式プロフィールをやめますか？「✓ 公式」の表示、公式メッセージ、口コミへの返信がすべて消えます。" : "手続きを取りやめますか？";
		if (!confirm(ask)) return c;
		await claims.remove(c.id);
		return null;
	}, "btn outline");

	function draw(c) {
		if (!c) return mount(body, form());
		const head = h("p", {}, h("strong", {}, "状況："), h("span", { class: `claim-status ${c.status}` }, STATUS[c.status]));
		const note = c.note ? h("div", { class: "notice" }, h("strong", {}, "マノリンクから"), h("p", { class: "prewrap", style: "margin:4px 0 0" }, c.note)) : null;
		const facts = h("dl", {}, row("名前", c.orgName), row("あなたの役職・担当", c.role), row("公式サイト", siteLink(c.website)));
		if (c.status === "rejected" || c.status === "revoked") return mount(body, head, note, h("h2", {}, "もう一度申し込む"), form(c));
		if (c.status === "approved") return mount(body, head, note, facts, messageForm(c), h("div", { class: "actions" }, withdraw(c, "公式プロフィールをやめる")));
		mount(body, head, facts,
			c.siteVerified
				? h("p", { class: "notice" }, "✓ 公式サイトの確認ができました。このサイトが本当にこの場所のものかを、マノリンクのスタッフが確認しています。結果は、このページに表示されます。")
				: [c.status === "review" ? h("p", { class: "notice" }, "スタッフが確認しています。この場所が公開している連絡先に、マノリンクから連絡し、下の確認コードをたずねることがあります。結果は、このページに表示されます。") : null, siteStep(c)],
			h("div", { class: "actions" }, withdraw(c, "手続きを取りやめる")));
	}

	function siteStep(c) {
		const tag = `<meta name="manolink-verification" content="${c.code}">`;
		return h("section", { class: "card claim-step" },
			h("h2", {}, "公式サイトで確認する"),
			h("p", {}, "公式サイトに確認コードをのせてください。サイトを管理している本人だと確認できます。次のどちらか1つで大丈夫です。"),
			h("h3", {}, "方法1：ファイルを置く"),
			h("p", { class: "small" }, "次の場所に、確認コードだけを書いたファイルを置きます。"),
			copyBox(new URL("/.well-known/manolink.txt", c.website).href), copyBox(c.code),
			h("h3", {}, "方法2：ページに1行加える"),
			h("p", { class: "small" }, "公式サイトのページ（", asText(c.website), "）の <head> の中に、次の1行を加えます。"),
			copyBox(tag),
			h("p", { class: "small muted" }, "サイトを作った会社や担当者に、この画面の内容を送って頼むこともできます。確認が終わったら、コードは消してもかまいません。"),
			h("div", { class: "actions" },
				button("サイトを確認する", () => claims.check(c.id)),
				c.status === "code" ? button("サイトを変更できない場合：スタッフに確認を頼む", () => claims.submit(c.id), "btn outline") : null));
	}

	function copyBox(value) {
		const b = h("button", { class: "chip", type: "button", onclick: async () => {
			try { await navigator.clipboard.writeText(value); b.textContent = "✓ コピーしました"; } catch { b.textContent = "選んでコピーしてください"; }
		} }, "コピー");
		return h("div", { class: "copy-box" }, h("code", { "data-no-furigana": "" }, value), b);
	}

	function form(old) {
		const user = currentUser();
		if (!user) {
			return h("div", { class: "card" }, h("p", {}, "手続きには、ログインが必要です。"),
				h("div", { class: "actions" }, h("a", { class: "btn primary", href: `#/login?next=${encodeURIComponent(location.hash)}` }, "ログイン"), h("a", { class: "btn outline", href: "#/signup" }, "新規登録")));
		}
		const org = h("input", { id: "claim-org", maxlength: 80, required: true, value: old?.orgName ?? "" });
		const role = h("input", { id: "claim-role", maxlength: 60, required: true, placeholder: "例：事務長、広報担当", value: old?.role ?? "" });
		const site = h("input", { id: "claim-site", type: "url", maxlength: 200, required: true, placeholder: "https://", value: old?.website ?? "" });
		const agree = h("input", { type: "checkbox" });
		const submit = h("button", { class: "btn primary", type: "submit" }, "次へ");
		return h("form", { class: "form card", novalidate: true, onsubmit: (e) => {
			e.preventDefault();
			if (!org.value.trim() || !role.value.trim() || !site.value.trim()) return status.show("すべての項目を入力してください。");
			if (!agree.checked) return status.show("代表する立場であることを確認して、チェックを入れてください。");
			run(submit, () => claims.start({ placeId: id, orgName: org.value, role: role.value, website: site.value }));
		} },
			h("label", { for: "claim-org" }, "病院・学校・団体・会社の名前（公開されます）"), org,
			h("label", { for: "claim-role" }, "あなたの役職・担当（公開されません）"), role,
			h("label", { for: "claim-site" }, "公式サイトのアドレス（公開されます）"), site,
			h("label", { class: "check" }, agree, " 私は、この場所を代表して手続きをする権限があります。"),
			h("p", { class: "small muted" }, "うその申し込みは、取り消します。", h("a", { href: "#/policy/terms" }, "利用規約")),
			submit);
	}

	function messageForm(c) {
		const ta = h("textarea", { id: "claim-message", maxlength: 500, rows: 5, placeholder: "例：受付に筆談ボードがあります。予約はウェブサイトからできます。" });
		ta.value = c.message;
		const saved = h("span", { class: "small", role: "status" });
		const submit = h("button", { class: "btn primary", type: "submit" }, "保存する");
		return h("form", { class: "form card", onsubmit: async (e) => {
			e.preventDefault();
			submit.disabled = true; saved.textContent = "";
			try { await claims.setMessage(c.id, ta.value); status.show(null); saved.textContent = "✓ 保存しました"; } catch (err) { status.show(err.message); } finally { submit.disabled = false; }
		} },
			h("label", { for: "claim-message" }, "公式メッセージ（500文字まで。空にすると表示されません）"), ta,
			h("div", { class: "actions" }, submit, saved));
	}

	if (!currentUser()) draw(null);
	else claims.forPlace(id).then(({ mine }) => draw(mine), (e) => { mount(body); status.show(e.message); });
	return page;
}

const row = (label, value) => h("div", { class: "place-row" }, h("dt", {}, label), h("dd", {}, value));

/** アカウント page: the profiles this account has claimed (null when there are none). */
export async function myClaims() {
	const list = await claims.mine();
	if (!list.length) return null;
	return h("div", { class: "card" }, h("h2", { style: "margin-top:0" }, "公式プロフィール"),
		h("ul", {}, list.map((c) => h("li", {}, h("a", { href: claimHref(c.placeId) }, c.orgName), "　", STATUS[c.status]))));
}

/** #/staff — claims to decide, and the verified ones. */
export function staffPage() {
	const status = statusBanner();
	const body = h("div", {}, h("p", { class: "muted" }, "読み込んでいます…"));

	async function load() {
		try {
			const list = await claims.staff();
			// The place's own details, to compare with what the claimant wrote
			const cards = await Promise.all(list.map(async (c) => ({ c, el: card(c, await findPlace(c.placeId)) })));
			const part = (title, s, empty) => {
				const els = cards.filter((x) => x.c.status === s).map((x) => x.el);
				return [h("h2", {}, `${title}（${els.length}件）`), ...(els.length ? els : [h("p", { class: "empty" }, empty)])];
			};
			mount(body, part("確認待ち", "review", "確認待ちの申し込みはありません。"), part("公式プロフィール", "approved", "公式プロフィールはまだありません。"));
		} catch (e) { mount(body); status.show(e.message); }
	}

	function card(c, p) {
		const note = h("textarea", { rows: 2, maxlength: 300, "aria-label": "相手へのメッセージ・理由", placeholder: "相手へのメッセージ（承認しない・取り消す場合は、理由が必要です）" });
		const act = (label, decision, cls) => {
			const b = h("button", { class: cls, type: "button", onclick: async () => {
				if (decision !== "approve" && !note.value.trim()) { note.focus(); return status.show("理由を書いてください。"); }
				if (decision === "approve" && !confirm(`「${c.orgName}」を「${p?.name ?? c.placeId}」の公式プロフィールとして承認しますか？`)) return;
				b.disabled = true;
				try { await claims.decide(c.id, decision, note.value); status.show(null); await load(); } catch (e) { status.show(e.message); b.disabled = false; }
			} }, label);
			return b;
		};
		const x = p?.item;
		return h("article", { class: "card" },
			h("h3", {}, h("a", { href: placeHref(c.placeId) }, p?.name ?? `（見つからない場所：${c.placeId}）`)),
			h("dl", {},
				x ? row("登録されている情報", asText([x.doctor, x.teachers, x.organizer, x.location, `${x.prefecture ?? ""}${x.address ?? ""}`].filter(Boolean).join("　"))) : null,
				row("申し込んだ名前", asText(c.orgName)), row("役職・担当", asText(c.role)), row("アカウント", asText(`${c.nickname ?? "-"}（${c.username ?? "-"}）`)),
				row("公式サイト", siteLink(c.website)),
				row("サイトの確認", c.siteVerified ? "✓ コードを確認しました" : "⚠ 確認できていません"),
				row("確認コード", asText(c.code)), row("申し込み日", jpDate(c.createdAt))),
			c.status === "review" ? h("p", { class: "notice small" }, c.siteVerified
				? "サイトの持ち主であることは確認できました。このサイトが、本当にこの場所の公式サイトかを確かめてから承認してください（住所・名前が合っているか、検索で同じサイトが出るか）。"
				: "サイトでの確認ができていません。申し込みに書かれた連絡先ではなく、自分で調べた公開の連絡先に連絡し、相手に確認コードを言って（書いて）もらってください。") : null,
			c.own ? h("p", { class: "muted" }, "自分の申し込みは、自分では決められません。")
				: [note, h("div", { class: "actions" }, c.status === "review"
					? [act("承認する", "approve", "btn primary"), act("承認しない", "reject", "btn outline")]
					: act("公式を取り消す", "revoke", "btn outline"))]);
	}

	if (currentUser()?.staff) load();
	else mount(body, h("p", { class: "empty" }, "このページは、マノリンクのスタッフ専用です。"));
	return h("div", {}, pageHeader("公式プロフィールの確認", "マノリンクのスタッフ用"), h("div", { class: "section claim-page" }, currentUser()?.staff ? staffNav("#/staff") : null, status, body));
}
