// イベントを作る: signed-in users post an event. It then shows on the イベント page and map for everyone.
// The place can be set by clicking the map, or found from the address with 国土地理院's address search.

import { h, statusBanner } from "../ui.js";
import { DATA } from "../data.js";
import { userEvents, currentUser, ApiError } from "../api.js";
import { loadLeaflet } from "../leaflet.js";

const PREFECTURES = [
	"北海道", "青森県", "岩手県", "宮城県", "秋田県", "山形県", "福島県", "茨城県", "栃木県", "群馬県", "埼玉県", "千葉県", "東京都", "神奈川県",
	"新潟県", "富山県", "石川県", "福井県", "山梨県", "長野県", "岐阜県", "静岡県", "愛知県", "三重県", "滋賀県", "京都府", "大阪府", "兵庫県",
	"奈良県", "和歌山県", "鳥取県", "島根県", "岡山県", "広島県", "山口県", "徳島県", "香川県", "愛媛県", "高知県", "福岡県", "佐賀県", "長崎県",
	"熊本県", "大分県", "宮崎県", "鹿児島県", "沖縄県",
];

export function createEventPage() {
	const me = currentUser();
	if (!me) {
		return h("div", { class: "section", style: "max-width:640px" }, h("div", { class: "card" },
			h("p", {}, "イベントを作るには、ログインしてください。"),
			h("p", {}, h("a", { class: "btn primary", href: "#/login" }, "ログイン"), " ", h("a", { class: "btn outline", href: "#/signup" }, "新規登録"))));
	}

	const field = (id, attrs = {}) => h("input", { id, ...attrs });
	const title = field("ev-title", { maxlength: 100, required: true, placeholder: "例：手話カフェ 1月の会" });
	const organizer = field("ev-org", { maxlength: 60, required: true, value: me.nickname });
	const cats = DATA.eventCategories.map((c) => h("input", { type: "checkbox", value: c.key }));
	const interpreter = h("input", { type: "checkbox" });
	const today = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10); // Japan date
	const date = field("ev-date", { type: "date", required: true, min: today });
	const time = field("ev-time", { type: "time", required: true, value: "13:00" });
	const online = h("input", { type: "checkbox", onchange: () => { place.hidden = online.checked; if (!online.checked) setTimeout(() => map?.invalidateSize(), 50); } });
	const pref = h("select", { id: "ev-pref" }, h("option", { value: "" }, "選んでください"), PREFECTURES.map((p) => h("option", { value: p }, p)));
	const address = field("ev-address", { maxlength: 100, placeholder: "例：大阪市北区梅田1-2-3" });
	const venue = field("ev-venue", { maxlength: 60, placeholder: "例：〇〇会館 2階ホール" });
	const description = h("textarea", { id: "ev-desc", maxlength: 2000, placeholder: "内容、参加費、申し込みの方法、情報保障（手話通訳・文字通訳）など" });
	const link = field("ev-url", { type: "url", maxlength: 300, placeholder: "https://" });
	const status = statusBanner();
	const submit = h("button", { class: "btn primary", type: "submit", style: "margin-top:16px" }, "イベントを登録する");

	// ---- Place on the map ----
	let map = null, marker = null, picked = null;
	const mapEl = h("div", { class: "map picker", role: "application", "aria-label": "イベントの場所の地図。地図をクリックすると、その場所に印がつきます。" });
	const mapNote = h("p", { class: "small muted", "aria-live": "polite" }, "地図をクリックすると、その場所に印がつきます。（なくても登録できます）");
	const findStatus = h("span", { class: "small", "aria-live": "polite" });
	function setPoint(lat, lon, zoom) {
		picked = { lat, lon };
		if (!map) return; // the map library is still loading
		if (marker) marker.setLatLng([lat, lon]);
		else marker = L.circleMarker([lat, lon], { radius: 11, color: "#1F3A5F", weight: 3, fillColor: "#29FE92", fillOpacity: 1 }).addTo(map);
		if (zoom) map.setView([lat, lon], zoom);
		mapNote.textContent = "場所を選びました。違う場合は、地図の正しい場所をクリックしてください。";
	}
	function clearPoint() {
		picked = null;
		marker?.remove();
		marker = null;
		mapNote.textContent = "地図をクリックすると、その場所に印がつきます。（なくても登録できます）";
	}
	async function findAddress() {
		const q = `${pref.value}${address.value.trim()}`;
		if (!q) { findStatus.textContent = "都道府県か住所を入力してください。"; return; }
		findStatus.textContent = "探しています…";
		try {
			const res = await fetch(`https://msearch.gsi.go.jp/address-search/AddressSearch?q=${encodeURIComponent(q)}`);
			const [hit] = await res.json();
			if (!hit) { findStatus.textContent = "見つかりませんでした。地図をクリックして選んでください。"; return; }
			const [lon, lat] = hit.geometry.coordinates;
			setPoint(lat, lon, 15);
			findStatus.textContent = `「${hit.properties.title}」の場所に印をつけました。`;
		} catch {
			findStatus.textContent = "住所から探せませんでした。地図をクリックして選んでください。";
		}
	}
	function initMap() {
		if (!mapEl.isConnected) return;
		map = L.map(mapEl, { minZoom: 5, maxZoom: 18 }).setView([36.2, 138.25], 5);
		map.attributionControl.setPrefix(false);
		L.tileLayer("https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png", {
			minZoom: 5, maxZoom: 18,
			attribution: '出典：<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">国土地理院</a>',
		}).addTo(map);
		map.on("click", (e) => setPoint(e.latlng.lat, e.latlng.lng));
	}
	loadLeaflet().then(() => requestAnimationFrame(() => requestAnimationFrame(() => {
		initMap();
		if (picked && map) setPoint(picked.lat, picked.lon, 15); // found from the address before the map was ready
	}))).catch(() => { mapNote.textContent = "地図を読み込めませんでした。場所の印なしでも登録できます。"; });

	const place = h("fieldset", { class: "plain" },
		h("label", { for: "ev-pref" }, "都道府県"), pref,
		h("label", { for: "ev-address" }, "市区町村・住所"), address,
		h("label", { for: "ev-venue" }, "会場名"), venue,
		h("label", {}, "地図の場所"),
		h("div", { class: "picker-tools" },
			h("button", { class: "chip", type: "button", onclick: findAddress }, "住所から地図で探す"),
			h("button", { class: "chip", type: "button", onclick: clearPoint }, "印を消す"),
			findStatus),
		mapEl, mapNote,
		h("p", { class: "small muted", style: "margin:0" }, "「住所から地図で探す」は、国土地理院の住所検索を使います。"));

	const form = h("form", {
		class: "form card",
		onsubmit: async (e) => {
			e.preventDefault();
			const categories = cats.filter((c) => c.checked).map((c) => c.value);
			const problem = !title.value.trim() ? "イベント名を入力してください。"
				: !organizer.value.trim() ? "主催者を入力してください。"
				: !categories.length ? "イベントの種類を1つ以上選んでください。"
				: !date.value || !time.value ? "日にちと開始時間を入力してください。"
				: !online.checked && !pref.value ? "都道府県を選んでください（オンラインの場合は「オンライン」にチェック）。"
				: null;
			if (problem) { status.show(problem); return; }
			submit.disabled = true;
			try {
				const ev = await userEvents.create({
					title: title.value, organizer: organizer.value, categories, hasInterpreter: interpreter.checked,
					startsAt: `${date.value}T${time.value}`, online: online.checked,
					prefecture: pref.value, address: address.value, venue: venue.value,
					lat: picked?.lat ?? null, lon: picked?.lon ?? null,
					description: description.value, url: link.value.trim(),
				});
				location.hash = `#/map?type=event&select=${encodeURIComponent(ev.id)}`;
			} catch (err) {
				status.show(err instanceof ApiError ? err.message : "登録できませんでした。");
			} finally { submit.disabled = false; }
		},
	},
		h("h2", { style: "margin-top:0" }, "イベントを作る"),
		h("p", { class: "small" }, "登録したイベントは、イベントのページと地図に、だれでも見られるように表示されます。"),
		h("label", { for: "ev-title" }, "イベント名"), title,
		h("label", { for: "ev-org" }, "主催者"), organizer,
		h("fieldset", { class: "plain" }, h("legend", {}, "イベントの種類（1つ以上）"),
			h("div", { class: "check-row" }, DATA.eventCategories.map((c, i) => h("label", { class: "check" }, cats[i], ` ${c.label}`)))),
		h("label", { class: "check" }, interpreter, " 手話通訳あり"),
		h("div", { class: "two-col" },
			h("div", {}, h("label", { for: "ev-date" }, "日にち"), date),
			h("div", {}, h("label", { for: "ev-time" }, "開始時間"), time)),
		h("label", { class: "check", style: "margin-top:12px" }, online, " オンラインで開く（会場なし）"),
		place,
		h("label", { for: "ev-desc" }, "説明"), description,
		h("label", { for: "ev-url" }, "詳しい情報のリンク（あれば）"), link,
		status, submit);

	return h("div", { class: "section", style: "max-width:760px" }, form);
}
