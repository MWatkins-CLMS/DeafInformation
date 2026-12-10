// The 47 prefectures: for the 行政 page's prefecture map (views/pref-map.js) and the prefecture pages
// (#/gov/pref/<slug>). Official site addresses checked December 2026.
// Map: a tile map (タイルマップ) — each prefecture is one square (北海道 bigger) roughly where it lies, so
// small prefectures such as 東京 or 香川 are as easy to tap as large ones. x, y: column and row; w, h: size.

export const REGIONS = [
	{ key: "hokkaido", label: "北海道" },
	{ key: "tohoku", label: "東北" },
	{ key: "kanto", label: "関東" },
	{ key: "chubu", label: "中部" },
	{ key: "kinki", label: "近畿" },
	{ key: "chugoku", label: "中国" },
	{ key: "shikoku", label: "四国" },
	{ key: "kyushu", label: "九州・沖縄" },
];

// [code, slug, name, short name on the map, capital (where the prefectural office is), region, official site, x, y, w, h]
const ROWS = [
	[1, "hokkaido", "北海道", "北海道", "札幌市", "hokkaido", "https://www.pref.hokkaido.lg.jp/", 13, 0, 2, 2],
	[2, "aomori", "青森県", "青森", "青森市", "tohoku", "https://www.pref.aomori.lg.jp/", 13, 2],
	[3, "iwate", "岩手県", "岩手", "盛岡市", "tohoku", "https://www.pref.iwate.jp/", 14, 3],
	[4, "miyagi", "宮城県", "宮城", "仙台市", "tohoku", "https://www.pref.miyagi.jp/", 14, 4],
	[5, "akita", "秋田県", "秋田", "秋田市", "tohoku", "https://www.pref.akita.lg.jp/", 13, 3],
	[6, "yamagata", "山形県", "山形", "山形市", "tohoku", "https://www.pref.yamagata.jp/", 13, 4],
	[7, "fukushima", "福島県", "福島", "福島市", "tohoku", "https://www.pref.fukushima.lg.jp/", 13, 5, 2, 1],
	[8, "ibaraki", "茨城県", "茨城", "水戸市", "kanto", "https://www.pref.ibaraki.jp/", 12, 6, 2, 1],
	[9, "tochigi", "栃木県", "栃木", "宇都宮市", "kanto", "https://www.pref.tochigi.lg.jp/", 12, 5],
	[10, "gunma", "群馬県", "群馬", "前橋市", "kanto", "https://www.pref.gunma.jp/", 11, 5],
	[11, "saitama", "埼玉県", "埼玉", "さいたま市", "kanto", "https://www.pref.saitama.lg.jp/", 11, 6],
	[12, "chiba", "千葉県", "千葉", "千葉市", "kanto", "https://www.pref.chiba.lg.jp/", 12, 7],
	[13, "tokyo", "東京都", "東京", "新宿区", "kanto", "https://www.metro.tokyo.lg.jp/", 11, 7],
	[14, "kanagawa", "神奈川県", "神奈川", "横浜市", "kanto", "https://www.pref.kanagawa.jp/", 11, 8],
	[15, "niigata", "新潟県", "新潟", "新潟市", "chubu", "https://www.pref.niigata.lg.jp/", 11, 4, 2, 1],
	[16, "toyama", "富山県", "富山", "富山市", "chubu", "https://www.pref.toyama.jp/", 10, 4],
	[17, "ishikawa", "石川県", "石川", "金沢市", "chubu", "https://www.pref.ishikawa.lg.jp/", 9, 4],
	[18, "fukui", "福井県", "福井", "福井市", "chubu", "https://www.pref.fukui.lg.jp/", 8, 5],
	[19, "yamanashi", "山梨県", "山梨", "甲府市", "chubu", "https://www.pref.yamanashi.jp/", 10, 6],
	[20, "nagano", "長野県", "長野", "長野市", "chubu", "https://www.pref.nagano.lg.jp/", 10, 5],
	[21, "gifu", "岐阜県", "岐阜", "岐阜市", "chubu", "https://www.pref.gifu.lg.jp/", 9, 5],
	[22, "shizuoka", "静岡県", "静岡", "静岡市", "chubu", "https://www.pref.shizuoka.jp/", 9, 7, 2, 1],
	[23, "aichi", "愛知県", "愛知", "名古屋市", "chubu", "https://www.pref.aichi.jp/", 9, 6],
	[24, "mie", "三重県", "三重", "津市", "kinki", "https://www.pref.mie.lg.jp/", 8, 7],
	[25, "shiga", "滋賀県", "滋賀", "大津市", "kinki", "https://www.pref.shiga.lg.jp/", 7, 6],
	[26, "kyoto", "京都府", "京都", "京都市", "kinki", "https://www.pref.kyoto.jp/", 6, 6],
	[27, "osaka", "大阪府", "大阪", "大阪市", "kinki", "https://www.pref.osaka.lg.jp/", 6, 7],
	[28, "hyogo", "兵庫県", "兵庫", "神戸市", "kinki", "https://web.pref.hyogo.lg.jp/", 5, 6, 1, 2],
	[29, "nara", "奈良県", "奈良", "奈良市", "kinki", "https://www.pref.nara.lg.jp/", 7, 7],
	[30, "wakayama", "和歌山県", "和歌山", "和歌山市", "kinki", "https://www.pref.wakayama.lg.jp/", 6, 8],
	[31, "tottori", "鳥取県", "鳥取", "鳥取市", "chugoku", "https://www.pref.tottori.lg.jp/", 4, 6],
	[32, "shimane", "島根県", "島根", "松江市", "chugoku", "https://www.pref.shimane.lg.jp/", 3, 6],
	[33, "okayama", "岡山県", "岡山", "岡山市", "chugoku", "https://www.pref.okayama.lg.jp/", 4, 7],
	[34, "hiroshima", "広島県", "広島", "広島市", "chugoku", "https://www.pref.hiroshima.lg.jp/", 3, 7],
	[35, "yamaguchi", "山口県", "山口", "山口市", "chugoku", "https://www.pref.yamaguchi.lg.jp/", 2, 7],
	[36, "tokushima", "徳島県", "徳島", "徳島市", "shikoku", "https://www.pref.tokushima.lg.jp/", 4, 9],
	[37, "kagawa", "香川県", "香川", "高松市", "shikoku", "https://www.pref.kagawa.lg.jp/", 4, 8],
	[38, "ehime", "愛媛県", "愛媛", "松山市", "shikoku", "https://www.pref.ehime.jp/", 3, 8],
	[39, "kochi", "高知県", "高知", "高知市", "shikoku", "https://www.pref.kochi.lg.jp/", 3, 9],
	[40, "fukuoka", "福岡県", "福岡", "福岡市", "kyushu", "https://www.pref.fukuoka.lg.jp/", 1, 8],
	[41, "saga", "佐賀県", "佐賀", "佐賀市", "kyushu", "https://www.pref.saga.lg.jp/", 0, 8],
	[42, "nagasaki", "長崎県", "長崎", "長崎市", "kyushu", "https://www.pref.nagasaki.jp/", 0, 9],
	[43, "kumamoto", "熊本県", "熊本", "熊本市", "kyushu", "https://www.pref.kumamoto.jp/", 1, 9],
	[44, "oita", "大分県", "大分", "大分市", "kyushu", "https://www.pref.oita.jp/", 2, 8],
	[45, "miyazaki", "宮崎県", "宮崎", "宮崎市", "kyushu", "https://www.pref.miyazaki.lg.jp/", 2, 9],
	[46, "kagoshima", "鹿児島県", "鹿児島", "鹿児島市", "kyushu", "https://www.pref.kagoshima.jp/", 1, 10],
	[47, "okinawa", "沖縄県", "沖縄", "那覇市", "kyushu", "https://www.pref.okinawa.lg.jp/", 0, 11],
];

export const PREFECTURES = ROWS.map(([code, slug, name, short, capital, region, url, x, y, w = 1, h = 1]) =>
	({ code, slug, name, short, capital, region, url, x, y, w, h }));

export const prefectureBySlug = (slug) => PREFECTURES.find((p) => p.slug === slug);

/** "県庁", "都庁", "道庁" or "府庁". */
export const officeName = (p) => ({ "都": "都庁", "道": "道庁", "府": "府庁" })[p.name.slice(-1)] ?? "県庁";
