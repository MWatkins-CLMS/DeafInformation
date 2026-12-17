// Talks to the same Cloudflare API as the app (ratings-api/). The server allows this site's address (CORS).
// Signed in, every request carries the account's token and the server acts as the account.

// For testing against a local server: localStorage.setItem("api-base", "http://localhost:8787/")
export const API_BASE = localStorage.getItem("api-base") || "https://deafinformation-api.development-37b.workers.dev/";

/** This browser's anonymous ID (like the app's device ID), kept in localStorage. */
export function deviceId() {
	let id = localStorage.getItem("device-id");
	if (!id) {
		id = crypto.randomUUID();
		localStorage.setItem("device-id", id);
	}
	return id;
}

const MESSAGES = {
	429: "短い時間に投稿が多すぎます。しばらくしてからもう一度お試しください。",
	404: "この投稿は削除されたか、非表示になりました。",
	403: "この操作は、質問した人だけができます。",
	400: "入力内容を確認してください（空欄や文字数オーバーがないか）。",
};

/** Messages for the server's error codes (accounts). */
const CODE_MESSAGES = {
	username_taken: "このユーザー名はすでに使われています。別の名前にしてください。",
	bad_username: "ユーザー名は、半角の英数字と「_」で3〜20文字にしてください。",
	reserved_name: "「公式」「運営」「スタッフ」「管理者」「マノリンク」など、マノリンクの運営者とまちがえられる名前は使えません。別の名前にしてください。",
	bad_password: "パスワードは8文字以上にしてください。",
	bad_nickname: "ニックネームを入力してください（30文字まで）。",
	bad_login: "ユーザー名またはパスワードが違います。",
	too_many_attempts: "パスワードの間違いが5回続いたため、このユーザー名でのログインを止めました。15分たつと、またログインできます。メールアドレスを登録している方は、お知らせのメールのリンクから、すぐにログインできます。",
	wrong_password: "パスワードが違います。",
	check_failed: "人による操作かどうかを確認できませんでした。もう一度お試しください。",
	too_many_signups: "今日は、お使いのネットワークからこれ以上アカウントを作れません。明日またお試しください。",
	same_password: "新しいパスワードが、今のパスワードと同じです。別のパスワードにしてください。",
	bad_email: "メールアドレスを正しく入力してください。",
	email_off: "今は、メールアドレスを登録できません。",
	email_failed: "確認のメールを送れませんでした。しばらくしてからもう一度お試しください。",
	too_many_emails: "確認のメールを送れる回数を超えました。明日またお試しください。",
	bad_link: "このリンクは使えません。期限が切れたか、すでに使われています。",
	session_expired: "ログインの有効期限が切れました。もう一度ログインしてください。",
	login_required: "ログインが必要です。ログインしてから、もう一度お試しください。",
	// イベントを作る
	bad_title: "イベント名を入力してください（100文字まで）。",
	bad_organizer: "主催者を入力してください（60文字まで）。",
	bad_categories: "イベントの種類を1つ以上選んでください。",
	bad_startsAt: "日にちと時間を正しく入力してください。",
	bad_startsAt_past: "過ぎた日時のイベントは登録できません。",
	bad_prefecture: "都道府県を選んでください。",
	bad_location: "地図の場所が日本の外になっています。地図で場所を選び直してください。",
	bad_url: "リンクは https:// から始まるURLを入力してください。",
	bad_description: "説明は2000文字までです。",
	bad_venue: "会場名は60文字までです。",
	bad_address: "住所は100文字までです。",
	too_many_events: "1日に登録できるイベントは10件までです。明日またお試しください。",
	// 口コミ
	bad_stars: "全体の評価（星）を選んでください。",
	bad_scores: "項目ごとの評価を選び直してください。",
	bad_pros: "「良かった点」を10文字以上、1000文字までで書いてください。",
	bad_cons: "「気になった点」を10文字以上、1000文字までで書いてください。",
	own_place: "自分が公式プロフィールを管理している場所には、評価や口コミをつけられません。",
	review_hidden: "この口コミは、マノリンクのスタッフが確認して非表示にしたため、書き直せません。",
	post_changed: "投稿の内容や状況が変わりました。ページを読み込み直して、もう一度確認してください。",
	own_post: "自分の投稿や、自分が関係する場所の口コミは、自分では決められません。",
	// 公式プロフィール
	bad_orgName: "名前を入力してください（80文字まで）。",
	bad_role: "役職・担当を入力してください（60文字まで）。",
	bad_website: "公式サイトのアドレスは、https:// から始まる、公開されているサイトのものを入力してください。",
	bad_message: "公式メッセージは500文字までです。",
	bad_reply: "返信は10文字以上、1000文字までで書いてください。",
	bad_note: "理由を書いてください。",
	reply_hidden: "この返信は、マノリンクのスタッフが確認して非表示にしました。",
	not_verified: "返信できるのは、確認済みの公式アカウントだけです。",
	claim_exists: "この場所の手続きは、すでに進んでいます。ページを読み込み直してください。",
	claim_not_found: "この手続きは見つかりませんでした。ページを読み込み直してください。",
	claim_state: "状況が変わっています。ページを読み込み直してください。",
	already_verified: "この場所には、すでに別の公式アカウントがあります。先にそちらを取り消してください。",
	own_claim: "自分の申し込みは、自分では決められません。",
	admin_only: "この操作は、管理者だけができます。",
	user_not_found: "このユーザー名のアカウントは見つかりませんでした。",
	not_staff: "この人は、スタッフではありません。ページを読み込み直してください。",
	is_admin: "管理者の権限は、このページでは変えられません。",
	staff_only: "この操作は、マノリンクのスタッフだけができます。",
	too_many_claims: "1日に申し込める数を超えました。明日またお試しください。",
	check_wait: "10秒ほど待ってから、もう一度押してください。",
	code_not_found: "公式サイトに確認コードが見つかりませんでした。コードをのせた場所を確かめてください。のせた直後は、反映まで時間がかかることがあります。",
	too_many_reviews: "1日に投稿できる口コミは10件までです。明日またお試しください。",
};

/** An API failure whose message is already written for the user (in Japanese). code is the server's error code, if any. */
export class ApiError extends Error {
	constructor(message, code) {
		super(message);
		this.code = code;
	}
}

async function request(method, path, body) {
	const headers = {};
	if (body) headers["Content-Type"] = "application/json";
	const token = localStorage.getItem("session-token");
	if (token) headers.Authorization = "Bearer " + token;
	let res;
	try {
		res = await fetch(API_BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
	} catch {
		throw new ApiError("サーバーに接続できませんでした。インターネット接続を確認してください。");
	}
	if (!res.ok) {
		const code = (await res.json().catch(() => null))?.code;
		// Signed out on the server (expired, or signed out elsewhere): forget the session here too.
		if ((code === "session_expired" || code === "login_required") && !path.startsWith("auth/")) endSession();
		throw new ApiError(CODE_MESSAGES[code] ?? MESSAGES[res.status] ?? "サーバーでエラーが起きました。しばらくしてからもう一度お試しください。", code);
	}
	return res.json();
}

const q = encodeURIComponent;

// ---- Accounts ----

/** The signed-in user {username, nickname}, or null. */
export function currentUser() {
	try {
		return JSON.parse(localStorage.getItem("session-user"));
	} catch {
		return null;
	}
}

function startSession({ token, user }) {
	localStorage.setItem("session-token", token);
	localStorage.setItem("session-user", JSON.stringify(user));
	window.dispatchEvent(new Event("auth-changed"));
	return user;
}

/** Forgets the session. The browser also gets a new anonymous ID, because the old one may now belong to the account. */
function endSession() {
	const had = localStorage.getItem("session-token") || localStorage.getItem("session-user");
	localStorage.removeItem("session-token");
	localStorage.removeItem("session-user");
	localStorage.setItem("device-id", crypto.randomUUID());
	if (had) window.dispatchEvent(new Event("auth-changed"));
}

export const auth = {
	/** Creates an account. What this browser already rated or posted moves into it. */
	/** check: the bot check's token, when the server asks for one (see options). */
	async signup(username, password, nickname, email, check) {
		const result = await request("POST", "auth/signup", { username, password, nickname, deviceId: deviceId(), email: email || undefined, check });
		startSession(result);
		return result;
	},
	/** unlock: from the link in the warning email, signs in even while the user name is blocked. */
	login: async (username, password, unlock) => startSession(await request("POST", "auth/login", { username, password, unlock: unlock || undefined })),
	/** {email: can an address be added?, checkKey: public key for the bot check at sign-up, or null when it is off} */
	options: () => request("GET", "auth/options"),
	/** Signs out every other device. */
	changePassword: (password, newPassword) => request("PUT", "auth/password", { password, newPassword }),
	/** {address, pending}: pending waits for its owner to open the link we sent. */
	email: async () => (await request("GET", "auth/me")).email ?? { address: null, pending: null },
	setEmail: (email, password) => request("PUT", "auth/email", { email, password }),
	removeEmail: (password) => request("DELETE", "auth/email", { password }),
	confirmEmail: (token) => request("POST", "auth/confirm-email", { token }),
	async logout() {
		try { await request("POST", "auth/logout"); } catch { /* signed out here anyway */ }
		endSession();
	},
	async deleteAccount(password) {
		await request("DELETE", "auth/me", { password });
		endSession();
	},
	/** On page load: checks the session is still valid and refreshes the nickname; signs out here if not. */
	async check() {
		if (!localStorage.getItem("session-token")) return;
		try {
			const { user } = await request("GET", "auth/me");
			localStorage.setItem("session-user", JSON.stringify(user));
			window.dispatchEvent(new Event("auth-changed"));
		} catch (e) {
			if (e.code === "session_expired") endSession();
		}
	},
};

// ---- Ratings ----
export const ratings = {
	/** { [id]: { average, count, myRating } } */
	async all() {
		const list = await request("GET", `ratings?deviceId=${q(deviceId())}`);
		return Object.fromEntries(list.map((s) => [s.clinicId, s]));
	},
	set: (id, stars) => request("PUT", `ratings/${q(id)}`, { deviceId: deviceId(), stars }),
	clear: (id) => request("DELETE", `ratings/${q(id)}?deviceId=${q(deviceId())}`),
};

// ---- Forum ----
export const forum = {
	/** board: "trouble" (困っている, the default) or "community" (コミュニティ). */
	list: ({ category, search, sort, board }) => {
		let path = `forum/questions?deviceId=${q(deviceId())}&sort=${sort || "new"}`;
		if (board) path += `&board=${q(board)}`;
		if (category) path += `&category=${q(category)}`;
		if (search && search.trim()) path += `&q=${q(search.trim())}`;
		return request("GET", path);
	},
	get: (id) => request("GET", `forum/questions/${id}?deviceId=${q(deviceId())}`),
	/** asStaff: carry the ✓ スタッフ mark (the server ignores it unless the account is staff). */
	ask: (nickname, category, title, body, board, asStaff) => request("POST", "forum/questions", { deviceId: deviceId(), nickname, category, title, body, board, asStaff }),
	answer: (id, nickname, body, asStaff) => request("POST", `forum/questions/${id}/answers`, { deviceId: deviceId(), nickname, body, asStaff }),
	vote: (targetType, targetId) => request("POST", "forum/votes", { deviceId: deviceId(), targetType, targetId }),
	accept: (questionId, answerId) => request("POST", `forum/questions/${questionId}/accept`, { deviceId: deviceId(), answerId }),
	report: (targetType, targetId, reason) => request("POST", "forum/reports", { deviceId: deviceId(), targetType, targetId, reason }),
	deleteQuestion: (id) => request("DELETE", `forum/questions/${id}?deviceId=${q(deviceId())}`),
	deleteAnswer: (id) => request("DELETE", `forum/answers/${id}?deviceId=${q(deviceId())}`),
};

// ---- Events posted by signed-in users ----
export const userEvents = {
	list: () => request("GET", `events?deviceId=${q(deviceId())}`),
	create: (event) => request("POST", "events", event),
	remove: (id) => request("DELETE", `events/${q(String(id).replace("user-event-", ""))}`),
};

// ---- News ----
export const news = { list: () => request("GET", "news") };

/** Nickname remembered between posts (like the app); the account's nickname when signed in. */
export const savedNickname = {
	get: () => currentUser()?.nickname || localStorage.getItem("forum-nickname") || "",
	set: (v) => localStorage.setItem("forum-nickname", v.trim()),
};

// ---- Written reviews (口コミ) of places ----
export const reviews = {
	/** { summary: {count, average, scores: {key: {average, count}}}, reviews: [...] } */
	list: (placeId) => request("GET", `reviews?placeId=${q(placeId)}&deviceId=${q(deviceId())}`),
	/** { placeId: count } — for 保存したもの */
	counts: (placeIds) => request("GET", `reviews/counts?placeIds=${placeIds.map(q).join(",")}`),
	/** review: { nickname, stars, scores, pros, cons, visited } (signed in only) */
	write: (placeId, review) => request("PUT", `reviews/${q(placeId)}`, review),
	remove: (id) => request("DELETE", `reviews/${id}`),
	report: (id, reason) => request("POST", `reviews/${id}/report`, { deviceId: deviceId(), reason }),
};

// ---- 公式プロフィール: verified owners of places (ratings-api/src/claims.ts) ----
export const claims = {
	/** { official: {orgName, website, message, siteVerified, since} | null, mine: claim | null } */
	forPlace: (placeId) => request("GET", `claims?placeId=${q(placeId)}`),
	verified: () => request("GET", "claims/verified"),
	mine: () => request("GET", "claims/mine"),
	start: (claim) => request("POST", "claims", claim),
	check: (id) => request("POST", `claims/${id}/check`),
	submit: (id) => request("POST", `claims/${id}/submit`),
	setMessage: (id, message) => request("PUT", `claims/${id}`, { message }),
	remove: (id) => request("DELETE", `claims/${id}`),
	staff: () => request("GET", "claims/staff"),
	decide: (id, decision, note) => request("POST", `claims/${id}/decide`, { decision, note }),
	reply: (reviewId, body) => request("PUT", `reviews/${reviewId}/reply`, { body }),
	removeReply: (reviewId) => request("DELETE", `reviews/${reviewId}/reply`),
	reportReply: (reviewId, reason) => request("POST", `reviews/${reviewId}/reply-report`, { deviceId: deviceId(), reason }),
};

// ---- 通報の確認 (ManoLink staff only, ratings-api/src/reports.ts) ----
export const reports = {
	/** { waiting: [post], hidden: [post] } */
	list: () => request("GET", "reports"),
	/** decision: "hide", "keep" or "restore" */
	decide: ({ type, id, version }, decision) => request("POST", "reports/decide", { type, id, version, decision }),
};

// ---- スタッフの管理 (admin only, ratings-api/src/staff.ts) ----
export const staff = {
	/** [{ username, nickname, role: "staff" | "admin" | "user", removedAt }]; "user" is former staff */
	list: () => request("GET", "staff"),
	/** isStaff: true makes the account staff, false an ordinary user */
	set: (username, isStaff) => request("POST", "staff", { username, staff: isStaff }),
	/** { username, nickname, role, removedAt, posts: [...] }: everything a staff member, or former one, posted */
	posts: (username) => request("GET", `staff/posts?username=${q(username)}`),
	/** Hides one of those posts (hidden: true), or shows it again */
	setHidden: (username, { type, id, version }, hidden) => request("POST", "staff/posts", { username, type, id, version, hidden }),
};
