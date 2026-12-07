// Talks to the same Cloudflare API as the app (ratings-api/). The server allows this site's address (CORS).

export const API_BASE = "https://deafinformation-api.development-37b.workers.dev/";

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

/** An API failure whose message is already written for the user (in Japanese). */
export class ApiError extends Error {}

async function request(method, path, body) {
	let res;
	try {
		res = await fetch(API_BASE + path, {
			method,
			headers: body ? { "Content-Type": "application/json" } : undefined,
			body: body ? JSON.stringify(body) : undefined,
		});
	} catch {
		throw new ApiError("サーバーに接続できませんでした。インターネット接続を確認してください。");
	}
	if (!res.ok) throw new ApiError(MESSAGES[res.status] ?? "サーバーでエラーが起きました。しばらくしてからもう一度お試しください。");
	return res.json();
}

const q = encodeURIComponent;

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
	list: ({ category, search, sort }) => {
		let path = `forum/questions?deviceId=${q(deviceId())}&sort=${sort || "new"}`;
		if (category) path += `&category=${q(category)}`;
		if (search && search.trim()) path += `&q=${q(search.trim())}`;
		return request("GET", path);
	},
	get: (id) => request("GET", `forum/questions/${id}?deviceId=${q(deviceId())}`),
	ask: (nickname, category, title, body) => request("POST", "forum/questions", { deviceId: deviceId(), nickname, category, title, body }),
	answer: (id, nickname, body) => request("POST", `forum/questions/${id}/answers`, { deviceId: deviceId(), nickname, body }),
	vote: (targetType, targetId) => request("POST", "forum/votes", { deviceId: deviceId(), targetType, targetId }),
	accept: (questionId, answerId) => request("POST", `forum/questions/${questionId}/accept`, { deviceId: deviceId(), answerId }),
	report: (targetType, targetId, reason) => request("POST", "forum/reports", { deviceId: deviceId(), targetType, targetId, reason }),
	deleteQuestion: (id) => request("DELETE", `forum/questions/${id}?deviceId=${q(deviceId())}`),
	deleteAnswer: (id) => request("DELETE", `forum/answers/${id}?deviceId=${q(deviceId())}`),
};

// ---- News ----
export const news = { list: () => request("GET", "news") };

/** Nickname remembered between posts (like the app). */
export const savedNickname = {
	get: () => localStorage.getItem("forum-nickname") ?? "",
	set: (v) => localStorage.setItem("forum-nickname", v.trim()),
};
