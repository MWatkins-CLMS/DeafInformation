// Place profile pages (#/place/<id>) with written reviews (口コミ), the review form (#/place/<id>/review),
// the ☆ 保存 button, and 保存したもの (#/saved).
//
// A place's own hospital, school or organiser can be verified (views/claim.js): ✓ 公式, a message, replies to reviews.
//
// Every review gives both 良かった点 and 気になった点 (the server requires both). With the posting rules the
// reviewer confirms, the 個人の感想です label on each review and the 通報 button, this keeps reviews balanced
// and lowers the risk of defamation (名誉毀損).

import { h, mount, statusBanner, pageHeader, starButtons, averageText, jpDateTime, jpDate, timeAgo, chipRow, staffMark } from "../ui.js";
import { DATA } from "../data.js";
import { reviews, claims, userEvents, currentUser, savedNickname } from "../api.js";
import { tapStar, loadRatings } from "./rated.js";
import { savedItems, isSaved, toggleSaved, removeSaved, markSeen, refreshCounts, newsFor } from "../saved.js";

const KINDS = {
	clinic: { label: "医療", map: "clinic" },
	school: { label: "学校", map: "school" },
	event: { label: "イベント", map: "event" },
	career: { label: "仕事", map: "career" },
};

/** Deaf-access scores asked for each kind of place (keys must match the server's SCORE_KEYS). */
const SCORES = {
	clinic: [
		["sign", "手話対応", "手話で話せる人がいる・手話通訳を使える"],
		["writing", "筆談・文字での対応", "筆談やタブレットなど、文字で伝え合える"],
		["booking", "電話以外の予約", "ネット・FAX・メールなどで予約や問い合わせができる"],
		["calling", "呼び出しの方法", "名前を声だけで呼ばない（番号表示・呼び出し機・肩をたたく など）"],
		["staff", "スタッフの理解", "聞こえないことを分かって、ていねいに対応してくれる"],
	],
	school: [
		["support", "聞こえへの支援", "情報保障（手話・文字・補聴援助）がある"],
		["teachers", "先生の手話・理解", "先生が手話を使える・聞こえについて理解がある"],
		["peers", "友だち・交流", "同じ立場の友だちや、交流の場がある"],
		["equipment", "設備", "字幕・光の合図・補聴援助システムなど"],
		["consult", "相談しやすさ", "困ったときに相談しやすい"],
	],
	event: [
		["interpreting", "手話通訳・字幕", "手話通訳や文字通訳（字幕）がある"],
		["clarity", "情報の分かりやすさ", "案内や資料が見て分かる"],
		["access", "申し込みのしやすさ", "電話以外で申し込める・問い合わせられる"],
		["staff", "スタッフの理解", "聞こえないことを分かって対応してくれる"],
	],
};
SCORES.career = SCORES.event;

const REPORT_REASONS = ["事実と違う内容がある", "個人名や、個人がわかる情報が書かれている", "悪口・差別的な内容", "宣伝・関係のない内容", "その他"];
const MIN_TEXT = 10;
const MAX_TEXT = 1000;

const catLabel = Object.fromEntries([...DATA.eventCategories, ...DATA.careerCategories].map((c) => [c.key, c.label]));

/** Finds a place by id: { id, kind, name, item } or null. Events posted by users are asked from the server. */
export async function findPlace(id) {
	const c = DATA.clinics.find((x) => x.id === id);
	if (c) return { id, kind: "clinic", name: c.name, item: c };
	const s = DATA.schools.find((x) => x.id === id);
	if (s) return { id, kind: "school", name: s.name, item: s };
	const e = DATA.events.find((x) => x.id === id);
	if (e) return { id, kind: "event", name: e.title, item: e };
	const k = DATA.careerEvents.find((x) => x.id === id);
	if (k) return { id, kind: "career", name: k.title, item: k };
	if (id.startsWith("user-event-")) {
		const u = (await userEvents.list().catch(() => [])).find((x) => x.id === id);
		if (u) return { id, kind: "event", name: u.title, item: u };
	}
	return null;
}

/** The address of a place's profile page. */
export const placeHref = (id) => `#/place/${encodeURIComponent(id)}`;

/** One line under the name: doctor and address, or date and venue. */
function placeSub(p) {
	const x = p.item;
	if (p.kind === "clinic") return [x.doctor, x.location].filter(Boolean).join("　");
	if (p.kind === "school") return [x.teachers, `${x.prefecture ?? ""}${x.address ?? ""}`].filter(Boolean).join("　");
	return `${jpDateTime(x.startsAt)}　${x.venue ?? ""}（${x.prefecture}${x.address ?? ""}）`;
}

/** ☆ 保存 / ★ 保存済み button. item: what to remember ({ kind, id, title, href, sub, startsAt, seen }). */
export function saveButton(item) {
	const btn = h("button", { class: "chip save-btn", type: "button" });
	const draw = () => {
		const on = isSaved(item.kind, item.id);
		btn.setAttribute("aria-pressed", String(on));
		btn.textContent = on ? "★ 保存済み" : "☆ 保存する";
		btn.title = on ? "保存をやめる" : "「保存したもの」に追加して、新しい口コミやコメントをお知らせします";
	};
	btn.addEventListener("click", () => { toggleSaved(typeof item.seen === "function" ? { ...item, seen: item.seen() } : item); draw(); });
	draw();
	return btn;
}

/** "★★★★☆" text for a 1–5 score. */
const starText = (n) => "★".repeat(n) + "☆".repeat(5 - n);

/** #/place/<id> */
export async function placePage(id) {
	const p = await findPlace(id);
	if (!p) {
		return h("div", { class: "section", "data-title": "見つかりません" },
			h("p", { class: "empty" }, "この場所は見つかりませんでした。", h("br"), h("a", { href: "#/map" }, "地図へ")));
	}
	const kind = KINDS[p.kind];
	const status = statusBanner();
	const summaryEl = h("div", { class: "review-summary card" }, h("p", { class: "muted" }, "口コミを読み込んでいます…"));
	const listEl = h("div", { class: "review-list" });
	const writeLink = h("a", { class: "btn primary", href: `${placeHref(id)}/review` }, "✎ 口コミを書く");
	const quickEl = h("div", { class: "quick-rating" });
	let data = { summary: { count: 0, average: 0, scores: {} }, reviews: [] };
	let sort = "new";
	let owner = { official: null, mine: null };
	const officialEl = h("div", {});

	const x = p.item;
	const details = p.kind === "clinic"
		? [row("医師", x.doctor), row("場所", x.location)]
		: p.kind === "school"
			? [row("先生", x.teachers), row("場所", `${x.prefecture ?? ""}${x.address ?? ""}`)]
			: [
				row("日時", jpDateTime(x.startsAt)),
				row("種類", x.categories.map((c) => catLabel[c]).filter(Boolean).join("・")),
				row("主催", x.organizer),
				row("会場", x.venue ? `${x.venue}（${x.prefecture}${x.address ?? ""}）` : `${x.prefecture}${x.address ?? ""}`),
				x.hasInterpreter ? row("手話通訳", h("span", { class: "badge green" }, "手話通訳あり")) : null,
				x.description ? row("説明", h("span", { class: "prewrap" }, x.description)) : null,
				x.url ? row("リンク", h("a", { href: x.url, target: "_blank", rel: "noopener noreferrer" }, "詳しい情報 ↗")) : null,
			];
	function row(label, value) { return value ? h("div", { class: "place-row" }, h("dt", {}, label), h("dd", {}, value)) : null; }

	const save = saveButton({ kind: "place", id, title: p.name, href: placeHref(id), sub: `${kind.label}　${placeSub(p)}`, startsAt: x.startsAt ?? null, seen: () => data.summary.count });

	const sortRow = chipRow([{ key: "new", label: "新しい順" }, { key: "high", label: "評価が高い順" }, { key: "low", label: "評価が低い順" }],
		(k) => k === sort, (k) => { sort = k; drawList(); }, "口コミの並べ方");

	const page = h("div", { class: "place-page", "data-title": p.name },
		pageHeader(p.name, `${kind.label}　${placeSub(p)}`),
		h("div", { class: "section" },
			h("a", { class: "small", href: `#/map?type=${kind.map}&select=${encodeURIComponent(id)}` }, "← 地図で見る"),
			status,
			officialEl,
			h("div", { class: "place-top" },
				h("div", { class: "card place-info" },
					h("div", { class: "place-actions" }, h("span", { class: "kind-tag" }, kind.label), save),
					h("dl", {}, details),
					quickEl),
				summaryEl),
			h("div", { class: "notice review-notice" },
				h("strong", {}, "口コミについて"),
				h("p", { class: "small" }, "口コミは、投稿した人それぞれの個人の感想・体験です。マノリンクの意見ではなく、内容の正しさを保証するものでもありません。"
					+ "どの口コミにも「良かった点」と「気になった点」の両方が書かれています。事実と違う内容や、個人がわかる情報を見つけたら「通報」してください。")),
			h("div", { class: "review-head" }, h("h2", { id: "reviews-title" }, "口コミ"), writeLink),
			sortRow.el,
			listEl));

	/** ✓ 公式 with the official message, or the way in for the place's own staff. */
	function drawOfficial() {
		const o = owner.official, mineOk = owner.mine?.status === "approved";
		mount(officialEl, o ? h("section", { class: "card official-box", "aria-label": "公式プロフィール" },
			h("div", {}, h("span", { class: "official-mark" }, "✓ 公式"), " ", h("strong", { "data-no-furigana": "" }, o.orgName)),
			o.message ? h("p", { class: "prewrap" }, o.message) : null,
			h("div", { class: "small" }, h("a", { href: o.website, target: "_blank", rel: "noopener noreferrer nofollow" }, "公式サイト ↗")),
			h("div", { class: "small muted" }, `マノリンクが${jpDate(o.since)}に、この場所の関係者であることを確認しました。`),
			mineOk ? h("a", { class: "chip", href: `${placeHref(id)}/claim` }, "公式メッセージを編集する") : null)
			: h("p", { class: "small" }, owner.mine ? "公式プロフィールの手続きがあります：" : "この病院・学校・団体・会社の方ですか？　",
				h("a", { href: `${placeHref(id)}/claim` }, owner.mine ? "状況を見る" : "公式プロフィールにする（本人確認）")));
	}

	function drawSummary() {
		const s = data.summary;
		const scores = SCORES[p.kind].filter(([key]) => s.scores[key]);
		mount(summaryEl,
			h("h2", {}, "口コミの評価"),
			s.count
				? [h("div", { class: "big-score" }, h("span", { class: "big-num" }, s.average.toFixed(1)), h("span", { class: "stars-text", "aria-hidden": "true" }, starText(Math.round(s.average))), h("span", { class: "muted" }, `（${s.count}件）`)),
					scores.length ? h("h3", { class: "small" }, "ろう者・難聴者にとって") : null,
					h("ul", { class: "score-bars" }, scores.map(([key, label]) => {
						const sc = s.scores[key];
						return h("li", {}, h("span", { class: "score-label" }, label),
							h("span", { class: "score-bar", role: "img", "aria-label": `${label} 5点中${sc.average}点（${sc.count}件）` }, h("i", { style: `width:${sc.average * 20}%` })),
							h("span", { class: "score-num" }, sc.average.toFixed(1)));
					}))]
				: h("p", { class: "muted" }, "まだ口コミはありません。最初の口コミを書いてみませんか？"));
	}

	function drawList() {
		sortRow.refresh();
		const mine = data.reviews.find((r) => r.mine);
		writeLink.hidden = owner.mine?.status === "approved"; // a place can't review itself
		writeLink.textContent = mine ? "✎ 自分の口コミを書き直す" : "✎ 口コミを書く";
		const order = { new: (a, b) => b.updatedAt - a.updatedAt, high: (a, b) => b.stars - a.stars || b.updatedAt - a.updatedAt, low: (a, b) => a.stars - b.stars || b.updatedAt - a.updatedAt }[sort];
		mount(listEl, data.reviews.length ? [...data.reviews].sort(order).map(reviewCard) : h("p", { class: "empty" }, "まだ口コミはありません。"));
	}

	function reviewCard(r) {
		const labels = Object.fromEntries(SCORES[p.kind].map(([k, l]) => [k, l]));
		const scoreChips = Object.entries(r.scores).filter(([k]) => labels[k]);
		return h("article", { class: "card review" },
			h("div", { class: "review-top" },
				h("span", { class: "review-stars", "aria-label": `5点中${r.stars}点` }, starText(r.stars)),
				h("span", { class: "review-label" }, "個人の感想です")),
			h("div", { class: "muted small" }, h("span", { "data-no-furigana": "" }, r.nickname), " ", staffMark(r), "　",
				r.visited ? `${r.visited.replace("-", "年").replace(/^(\d+)年0?(\d+)$/, "$1年$2月")}に利用　` : "",
				`投稿：${timeAgo(r.updatedAt)}`, r.updatedAt !== r.createdAt ? "（書き直し）" : ""),
			scoreChips.length ? h("ul", { class: "review-scores small" }, scoreChips.map(([k, v]) => h("li", {}, `${labels[k]} ${v}`))) : null,
			h("div", { class: "pros-cons" },
				h("section", { class: "pros" }, h("h3", {}, "良かった点"), h("p", { class: "prewrap" }, r.pros)),
				h("section", { class: "cons" }, h("h3", {}, "気になった点"), h("p", { class: "prewrap" }, r.cons))),
			replyPart(r),
			h("div", { class: "actions" },
				r.mine
					? [h("a", { class: "chip", href: `${placeHref(id)}/review` }, "書き直す"),
						h("button", { class: "chip", type: "button", onclick: () => removeReview(r) }, "削除")]
					: h("button", { class: "chip", type: "button", onclick: () => reportReview(r) }, "通報")));
	}

	/** The verified place's reply, and (for that place) the box to write it. */
	function replyPart(r) {
		const canReply = owner.mine?.status === "approved";
		if (!r.reply && !canReply) return null;
		const el = h("div", {});
		const show = () => mount(el,
			r.reply ? h("section", { class: "review-reply" },
				h("div", {}, h("span", { class: "official-mark" }, "✓ 公式"), " ", h("strong", { "data-no-furigana": "" }, r.reply.orgName), " からの返信"),
				h("p", { class: "prewrap" }, r.reply.body),
				h("div", { class: "muted small" }, timeAgo(r.reply.updatedAt), r.updatedAt > r.reply.updatedAt ? "（口コミが書き直される前の返信です）" : ""),
				canReply ? null : h("button", { class: "chip", type: "button", onclick: () => reportReview(r, true) }, "返信を通報")) : null,
			canReply ? h("div", { class: "actions" },
				h("button", { class: "chip", type: "button", onclick: edit }, r.reply ? "返信を書き直す" : "返信する"),
				r.reply ? h("button", { class: "chip", type: "button", onclick: remove }, "返信を削除") : null) : null);
		function edit() {
			const ta = h("textarea", { rows: 4, maxlength: MAX_TEXT, "aria-label": "口コミへの返信" });
			ta.value = r.reply?.body ?? "";
			const send = h("button", { class: "btn primary", type: "submit" }, "返信を公開する");
			mount(el, h("form", { class: "form", onsubmit: async (ev) => {
				ev.preventDefault();
				send.disabled = true;
				try { await claims.reply(r.id, ta.value); await load(); } catch (e) { status.show(e.message); status.scrollIntoView({ block: "center" }); send.disabled = false; }
			} },
				h("p", { class: "small muted" }, "返信は公開されます。相手がだれかを推測したり、診療の内容や個人がわかる情報を書いたりしないでください。"),
				ta, h("div", { class: "actions" }, send, h("button", { class: "btn outline", type: "button", onclick: show }, "やめる"))));
			ta.focus();
		}
		async function remove() {
			if (!confirm("返信を削除しますか？")) return;
			try { await claims.removeReply(r.id); await load(); } catch (e) { status.show(e.message); }
		}
		show();
		return el;
	}

	async function removeReview(r) {
		if (!confirm("あなたの口コミを削除しますか？")) return;
		try { await reviews.remove(r.id); await load(); } catch (e) { status.show(e.message); }
	}

	async function reportReview(r, isReply = false) {
		const choice = prompt(`通報する理由の番号を入力してください。\n${REPORT_REASONS.map((t, i) => `${i + 1}. ${t}`).join("\n")}`, "1");
		if (choice === null) return;
		const reason = REPORT_REASONS[Number(choice) - 1];
		if (!reason) { status.show("1〜5の番号を入力してください。"); return; }
		try {
			await (isReply ? claims.reportReply(r.id, reason) : reviews.report(r.id, reason));
			alert("通報を受け付けました。ありがとうございます。マノリンクのスタッフが内容を確認して、非表示にするかどうかを決めます。");
		} catch (e) { status.show(e.message); }
	}

	async function load() {
		try {
			data = await reviews.list(id);
			status.show(null);
			markSeen("place", id, data.summary.count);
		} catch (e) {
			status.show(e.message);
		}
		drawSummary();
		drawList();
	}

	// The quick star rating (stars only, shared with the app), as on the 地図 cards
	let summaries = {};
	function drawQuick() {
		const s = summaries[id];
		mount(quickEl,
			h("div", { class: "small muted" }, p.kind === "event" || p.kind === "career" ? "ろう者にやさしい度（星だけの評価）" : "星だけの評価", "　", averageText(s?.average ?? 0, s?.count ?? 0)),
			starButtons(s?.myRating ?? 0, (star) => tapStar(x, star, summaries, status, drawQuick)));
	}
	drawQuick();
	loadRatings(status).then((s) => { summaries = s; drawQuick(); });
	load();
	drawOfficial();
	claims.forPlace(id).then((o) => { owner = o; drawOfficial(); drawList(); }, () => { /* the page works without it */ });
	return page;
}

/** #/place/<id>/review — write (or rewrite) your review. */
export async function reviewFormPage(id) {
	const p = await findPlace(id);
	if (!p) return h("p", { class: "empty", "data-title": "見つかりません" }, "この場所は見つかりませんでした。");
	const title = `口コミを書く：${p.name}`;
	const back = h("a", { class: "small", href: placeHref(id) }, `← ${p.name}`);
	const user = currentUser();
	if (!user) {
		return h("div", { "data-title": title },
			pageHeader("口コミを書く", p.name),
			h("div", { class: "section" }, back,
				h("div", { class: "card", style: "margin-top:12px" },
					h("p", {}, "口コミを書くには、ログインが必要です。（1つの場所に、1人1件まで書けます）"),
					h("div", { class: "actions" }, h("a", { class: "btn primary", href: `#/login?next=${encodeURIComponent(location.hash)}` }, "ログイン"), h("a", { class: "btn outline", href: "#/signup" }, "新規登録")))));
	}

	const status = statusBanner();
	let mine = null;
	try { mine = (await reviews.list(id)).reviews.find((r) => r.mine) ?? null; } catch { /* a new review */ }

	let stars = mine?.stars ?? 0;
	const scores = { ...(mine?.scores ?? {}) };
	const starsEl = h("div", {});
	const drawStars = () => mount(starsEl, starButtons(stars, (s) => { stars = s; drawStars(); }));
	drawStars();

	const scoreRows = SCORES[p.kind].map(([key, label, hint]) => {
		const name = `score-${key}`;
		const opts = [0, 1, 2, 3, 4, 5].map((n) => h("label", { class: "score-opt" },
			h("input", { type: "radio", name, value: n, checked: (scores[key] ?? 0) === n, onchange: () => { if (n) scores[key] = n; else delete scores[key]; } }),
			n ? String(n) : "わからない"));
		return h("fieldset", { class: "score-row" }, h("legend", {}, label, h("span", { class: "small muted" }, `　${hint}`)), h("div", { class: "score-opts" }, opts));
	});

	const textBox = (value, placeholder) => {
		const ta = h("textarea", { maxlength: MAX_TEXT, rows: 5, placeholder });
		ta.value = value ?? "";
		const counter = h("div", { class: "small muted counter", "aria-live": "polite" });
		const update = () => {
			const n = ta.value.trim().length;
			counter.textContent = n < MIN_TEXT ? `あと${MIN_TEXT - n}文字以上（${n}文字）` : `${n} / ${MAX_TEXT}文字`;
			counter.classList.toggle("short", n < MIN_TEXT);
		};
		ta.addEventListener("input", update);
		update();
		return { ta, counter };
	};
	const pros = textBox(mine?.pros, "例：受付で筆談ボードをすぐに出してくれた。順番は番号の表示で分かった。");
	const cons = textBox(mine?.cons, "例：診察室では口元が見えにくく、説明が分かりにくかった。予約は電話だけだった。");
	const visited = h("input", { type: "month", value: mine?.visited ?? "", max: new Date().toISOString().slice(0, 7) });
	const nick = h("input", { value: mine?.nickname ?? savedNickname.get(), maxlength: 30 });

	const RULES = [
		"自分が実際に利用・参加した体験を書いています。",
		"人の名前（医師・先生・スタッフなど）や、個人がわかる情報は書いていません。",
		"事実と違うこと、決めつけ、悪口は書いていません。感じたことは「〜と感じた」のように書いています。",
	];
	const checks = RULES.map((r) => h("input", { type: "checkbox", required: true }));
	const submit = h("button", { class: "btn primary", type: "submit" }, mine ? "口コミを書き直す" : "口コミを投稿する");

	async function send(ev) {
		ev.preventDefault();
		const pv = pros.ta.value.trim(), cv = cons.ta.value.trim();
		if (!stars) return status.show("全体の評価（星）を選んでください。");
		if (pv.length < MIN_TEXT) { pros.ta.focus(); return status.show(`「良かった点」を${MIN_TEXT}文字以上書いてください。良い点と気になる点の両方を書くことで、公平な口コミになります。`); }
		if (cv.length < MIN_TEXT) { cons.ta.focus(); return status.show(`「気になった点」を${MIN_TEXT}文字以上書いてください。特になければ、「こうなるともっと良い」と思う点を書いてください。`); }
		if (checks.some((c) => !c.checked)) return status.show("投稿のルールを確認して、3つすべてにチェックを入れてください。");
		const all = `${pv}\n${cv}`;
		if (/\d{2,4}[-ー－‐]\d{2,4}[-ー－‐]\d{3,4}|[\w.+-]+@[\w-]+\.[\w.]+/.test(all)) return status.show("電話番号やメールアドレスは書かないでください。");
		// Names with an honorific (田中先生, 山田さん …): ask once
		const named = all.match(/[一-鿿]{1,4}(先生|医師|さん|様|氏)/g)?.filter((m) => !/^(看護師|受付|担当|お医者|医者|先生|職員|お子|患者|皆|お客|利用者|生徒|学生|保護者|通訳|親御)/.test(m));
		if (named?.length && !confirm(`「${named[0]}」のような、人の名前が書かれていませんか？\n個人名は書かないでください（「医師」「受付の人」などにしてください）。\n\nこのまま投稿する場合は「OK」を押してください。`)) return;
		submit.disabled = true;
		try {
			savedNickname.set(nick.value);
			await reviews.write(id, { nickname: nick.value.trim(), stars, scores, pros: pv, cons: cv, visited: visited.value || null });
			location.hash = placeHref(id);
		} catch (e) {
			status.show(e.message);
			submit.disabled = false;
		}
	}

	return h("div", { "data-title": title },
		pageHeader(mine ? "口コミを書き直す" : "口コミを書く", p.name),
		h("form", { class: "section review-form", novalidate: true, onsubmit: send },
			back,
			h("div", { class: "notice", style: "margin:12px 0" },
				h("strong", {}, "公平な口コミのために"),
				h("p", { class: "small" }, "「良かった点」と「気になった点」の両方を書いてください（どちらも10文字以上）。"
					+ "口コミは、あなたの個人の感想として公開されます。1つの場所に1人1件までで、あとから書き直せます。")),
			h("h2", {}, "全体の評価", h("span", { class: "req" }, "必須")),
			starsEl,
			h("h2", {}, "ろう者・難聴者にとって", h("span", { class: "small muted" }, "　分かる項目だけ")),
			scoreRows,
			h("label", { class: "field" }, h("span", { class: "field-label pros-label" }, "良かった点", h("span", { class: "req" }, "必須")), pros.ta, pros.counter),
			h("label", { class: "field" }, h("span", { class: "field-label cons-label" }, "気になった点", h("span", { class: "req" }, "必須")),
				h("span", { class: "small muted" }, "特になければ、「こうなるともっと良い」と思う点を書いてください。"), cons.ta, cons.counter),
			h("label", { class: "field" }, h("span", { class: "field-label" }, "利用した時期（任意）"), visited),
			h("label", { class: "field" }, h("span", { class: "field-label" }, "ニックネーム"), nick),
			h("fieldset", { class: "rules" }, h("legend", {}, "投稿のルール（すべてにチェック）"),
				RULES.map((r, i) => h("label", { class: "check" }, checks[i], r)),
				h("p", { class: "small muted" }, "ルールに反する口コミは、スタッフが確認して非表示にすることがあります。", h("a", { href: "#/policy/terms" }, "利用規約"))),
			status,
			h("div", { class: "actions" }, submit, h("a", { class: "btn outline", href: placeHref(id) }, "やめる"))));
}

/** #/saved — 保存したもの, with what is new for each. */
export function savedPage() {
	const status = statusBanner();
	const listEl = h("div", {}, h("p", { class: "muted" }, "読み込んでいます…"));
	const GROUPS = [
		["place", "場所（医療・学校・イベント・仕事）", "口コミ"],
		["trouble", "困っている", "回答"],
		["community", "コミュニティ", "コメント"],
	];
	function draw(counts) {
		const items = savedItems();
		if (!items.length) {
			mount(listEl, h("p", { class: "empty" }, "まだ保存したものはありません。", h("br"),
				"病院・学校・イベントのページや、「困っている」「コミュニティ」の話題にある「☆ 保存する」を押すと、ここに追加されます。"));
			return;
		}
		mount(listEl, GROUPS.map(([kind, label, word]) => {
			const group = items.filter((x) => x.kind === kind);
			if (!group.length) return null;
			return h("section", { class: "saved-group" }, h("h2", {}, label),
				group.map((x) => {
					const n = newsFor(x, counts);
					return h("article", { class: `card saved-item${n.added || n.soon !== null ? " has-news" : ""}` },
						h("div", { class: "saved-main" },
							h("a", { href: x.href, class: "saved-title" }, x.title),
							x.sub ? h("div", { class: "small muted" }, x.sub) : null,
							h("div", { class: "saved-news" },
								n.added ? h("span", { class: "news-badge" }, `新しい${word} ${n.added}件`) : null,
								n.soon !== null ? h("span", { class: "news-badge soon" }, n.soon === 0 ? "今日です" : `あと${n.soon}日`) : null,
								n.removed ? h("span", { class: "small muted" }, "削除されたか、非表示になりました") : null)),
						h("button", { class: "chip", type: "button", onclick: () => { removeSaved(x.kind, x.id); draw(counts); } }, "保存をやめる"));
				}));
		}));
	}
	draw(null);
	refreshCounts(true).then(draw, () => { status.show("新しい口コミ・コメントを確認できませんでした。"); draw(null); });
	return h("div", {},
		pageHeader("保存したもの", "保存した場所や話題と、そのお知らせ（新しい口コミ・コメント、もうすぐのイベント）"),
		h("div", { class: "section" },
			status,
			h("p", { class: "small muted" }, "保存したものは、このブラウザに記録されます（ほかの端末やアプリとは共有されません）。"),
			listEl));
}
