/**
 * Names that could pass someone off as ManoLink itself (staff, admin, 公式, 運営, マノリンク…). Only staff and admins may
 * use them, so that a scammer can't look official. Checked wherever people choose a name: the user name and nickname
 * at sign-up, the nickname typed on posts and reviews, and (for ManoLink's own name only) event organisers and
 * profile claims, because a real organisation can have a 事務局 or a サポートセンター.
 *
 * Names are compared after undoing common disguises: full-width letters, accents, look-alike letters and digits
 * (Аdmin with a Cyrillic А, adm1n, rn for m), repeated letters, hidden characters, spaces and dots between letters,
 * hiragana for katakana. It can't catch everything, so the report button still matters.
 */

import { type Env, error } from "./http";
import { isStaff, signedInUser } from "./auth";

/** Look-alikes → the plain letter. l, 1, | and ! all become i (and so does the l in the words below). */
const LOOKALIKES: Record<string, string> = Object.fromEntries(
	Object.entries({
		a: "4@аαɑᴀ", c: "сᴄ", d: "ԁᴅ", e: "3еεᴇ", f: "ꜰ", g: "ɡ", h: "һ", i: "1l!|іιıӏɪʟ", k: "кκᴋ", m: "мμᴍ", n: "пηɴ",
		o: "0оοᴏ", p: "рρᴘ", r: "гʀ", s: "5$ѕꜱ", t: "7тτᴛ", u: "υᴜ", x: "хχ", y: "уγ",
	}).flatMap(([plain, like]) => [...like].map((c) => [c, plain])),
);
const SMALL_KANA: Record<string, string> = { ぁ: "あ", ぃ: "い", ぅ: "う", ぇ: "え", ぉ: "お", っ: "つ", ゃ: "や", ゅ: "ゆ", ょ: "よ", ゎ: "わ" };

/** One character in plain form; "" for one that doesn't show or only lengthens, " " for a space, dot or symbol. */
function plain(c: string): string {
	if (LOOKALIKES[c]) return LOOKALIKES[c];
	if (/[\p{Cf}\p{M}ー]/u.test(c)) return "";
	if (c >= "ァ" && c <= "ヶ") c = String.fromCharCode(c.charCodeAt(0) - 0x60);
	if (SMALL_KANA[c]) return SMALL_KANA[c];
	return /[\p{L}\p{N}]/u.test(c) ? c : " ";
}

function fold(name: string): string {
	const base = name.normalize("NFKD").replace(/[̀-ͯ]/g, "").normalize("NFC").toLowerCase();
	return [...base].map(plain).join("");
}

/** A word as a pattern on folded text: each letter may be repeated. not: what may not follow (harmless longer words). */
function word(w: string, not = ""): RegExp {
	const letters = [...fold(w)].map((c) => `${c}+`).join("");
	return new RegExp(letters + (not ? `(?!${not.split("|").map(fold).join("|")})` : ""), "gu");
}

const BRAND = [word("manolink"), word("manorink"), word("manosense"), word("マノリンク"), word("マノセンス")];
const OFFICIAL = [
	word("admin", "ton"), // badminton
	word("staff", "a|ord"), // Mustaffa, Stafford
	word("support", "er"), word("official"), word("moderator"), word("webmaster"), word("helpdesk"), word("verified"),
	word("公式"), word("運営"), word("运营"), word("官方"), word("管理者"), word("管理人"), word("管理員"), word("管理员"), word("管理部"), word("管理局"), word("事務局"),
	word("窓口"), word("認証済"), word("確認済"),
	word("スタッフ"), word("サポート"), word("アドミン"), word("アドミニ"), word("オフィシャル"), word("モデレーター"), word("ヘルプデスク"),
	word("かんりしゃ"), word("かんりにん"), word("うんえい"), word("じむきょく"), word("こうしき"),
];

function contains(name: string, words: RegExp[]): boolean {
	const folded = fold(name);
	return [folded, folded.replace(/rn/g, "m")].some((text) => {
		// The text without its spaces, remembering where each part began. A match may run over a space ("ad min") only
		// from the start of a part: "Nomad Minami" also has a-d-m-i-n in it.
		const parts = text.split(" ").filter(Boolean);
		const joined = parts.join("");
		const starts = new Set<number>();
		let at = 0;
		for (const p of parts) { starts.add(at); at += p.length; }
		return words.some((w) => [...joined.matchAll(w)].some((m) => {
			if (starts.has(m.index)) return true;
			for (let i = m.index + 1; i < m.index + m[0].length; i++) if (starts.has(i)) return false;
			return true;
		}));
	});
}

/** The name says ManoLink, or sounds like its staff, or carries a ✓ like the one verified places have. */
export function soundsOfficial(name: string): boolean {
	return /[✓✔☑✅🗸🛡]/u.test(name) || contains(name, BRAND) || contains(name, OFFICIAL);
}

/** The name uses ManoLink's own name. */
export function usesBrand(name: string): boolean {
	return contains(name, BRAND);
}

/**
 * Checks the name on a post. refused: someone who isn't staff used a reserved name. Otherwise asStaff says whether the
 * post carries the ✓ スタッフ mark: staff and admins get it when they ask for it (asked), and always with a reserved
 * name, so an official-sounding name without the mark is never genuine. Only the account's role counts, at the time of
 * writing: the mark is stored with the post and stays if the author later leaves the staff.
 */
export async function checkName(request: Request, env: Env, name: unknown, asked: unknown = false, reserved = soundsOfficial):
	Promise<{ refused: Response } | { refused: null; asStaff: 0 | 1 }> {
	const official = typeof name === "string" && name.length <= 200 && reserved(name); // longer: refused by its own limit
	if (!official && asked !== true) return { refused: null, asStaff: 0 };
	const user = await signedInUser(request, env);
	if (user && isStaff(user)) return { refused: null, asStaff: 1 };
	return official ? { refused: reservedName() } : { refused: null, asStaff: 0 };
}

export const reservedName = (): Response => error(400, "That name is reserved for ManoLink staff", "reserved_name");
