#!/usr/bin/env node
/**
 * Admin tool for the app's ニュース (official announcements) page.
 *
 * Posting goes straight into the D1 database through Wrangler, using YOUR Cloudflare login
 * (`npx wrangler login`). The public API has no way to post, so only people with access to the
 * Cloudflare account can publish official announcements.
 *
 *   npm run news -- --title "タイトル" --body "本文"                 post a お知らせ
 *   npm run news -- --title "…" --body-file notice.txt --category important --pin
 *   npm run news -- --list                                           show recent posts (with ids)
 *   npm run news -- --hide 3                                         take post 3 down
 *   npm run news -- --unhide 3                                       put it back
 *
 * Options:
 *   --category important|notice|update|event   (default: notice)  重要 / お知らせ / アプリ更新 / イベント
 *   --pin           keep this post at the top of the page
 *   --local         use the local test database (`npm run dev`) instead of the live one
 */

import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";

const DB = "deafinformation-db";
const CATEGORIES = { important: "重要", notice: "お知らせ", update: "アプリ更新", event: "イベント" };
const LIMITS = { title: 120, body: 5000 };

const args = parseArgs(process.argv.slice(2));
const target = args.local ? "--local" : "--remote";
const where = args.local ? "local test database" : "LIVE database";

if (args.help) usage(0);

if (args.list) {
	run(`SELECT id, CASE hidden WHEN 1 THEN 'hidden' ELSE 'visible' END AS state, category, pinned,
	        datetime(published_at, 'unixepoch', '+9 hours') AS published_jst, title
	   FROM news_posts ORDER BY published_at DESC, id DESC LIMIT 30;`, true);
} else if (args.hide !== undefined || args.unhide !== undefined) {
	const id = Number(args.hide ?? args.unhide);
	if (!Number.isInteger(id) || id <= 0) fail("--hide / --unhide needs a post id (see --list)");
	run(`UPDATE news_posts SET hidden = ${args.hide !== undefined ? 1 : 0} WHERE id = ${id};`);
	console.log(`Post ${id} is now ${args.hide !== undefined ? "hidden" : "visible"} (${where}).`);
} else {
	const title = (args.title ?? "").trim();
	const body = (args["body-file"] ? readFileSync(args["body-file"], "utf8") : (args.body ?? "")).trim();
	const category = args.category ?? "notice";
	if (!title) fail("--title is required");
	if (!body) fail("--body or --body-file is required");
	if (title.length > LIMITS.title) fail(`title is longer than ${LIMITS.title} characters`);
	if (body.length > LIMITS.body) fail(`body is longer than ${LIMITS.body} characters`);
	if (!(category in CATEGORIES)) fail(`--category must be one of: ${Object.keys(CATEGORIES).join(", ")}`);

	run(`INSERT INTO news_posts (category, title, body, pinned, published_at)
	     VALUES (${sql(category)}, ${sql(title)}, ${sql(body)}, ${args.pin ? 1 : 0}, unixepoch());`);
	console.log(`Posted to the ${where}: [${CATEGORIES[category]}]${args.pin ? " (pinned)" : ""} ${title}`);
}

// ---------- helpers ----------

/** Runs SQL against the database via a temporary UTF-8 file (avoids shell quoting problems with Japanese text). */
function run(statement, show = false) {
	const dir = join(process.cwd(), ".wrangler", "tmp");
	mkdirSync(dir, { recursive: true });
	const file = join(dir, `news-${Date.now()}.sql`);
	writeFileSync(file, statement, "utf8");
	try {
		// One command string (no separate args) so Node doesn't warn about unescaped shell args;
		// every part is fixed text or our own temp file path.
		const result = spawnSync(`npx wrangler d1 execute ${DB} ${target} --yes --file="${file}"`, {
			stdio: show ? "inherit" : ["inherit", "pipe", "inherit"],
			shell: true,
			encoding: "utf8",
		});
		if (result.status !== 0) fail("Wrangler failed. If it asked you to log in, run: npx wrangler login");
	} finally {
		rmSync(file, { force: true });
	}
}

/** SQL string literal: wrap in single quotes and double any single quotes inside. */
function sql(text) {
	return `'${String(text).replace(/'/g, "''")}'`;
}

function parseArgs(argv) {
	const out = {};
	for (let i = 0; i < argv.length; i++) {
		const a = argv[i];
		if (!a.startsWith("--")) fail(`unexpected argument: ${a}`);
		const key = a.slice(2);
		if (["pin", "local", "list", "help"].includes(key)) out[key] = true;
		else {
			if (i + 1 >= argv.length) fail(`${a} needs a value`);
			out[key] = argv[++i];
		}
	}
	return out;
}

function fail(message) {
	console.error(`Error: ${message}\n`);
	usage(1);
}

function usage(code) {
	console.log(`Usage:
  npm run news -- --title "タイトル" --body "本文" [--category important|notice|update|event] [--pin] [--local]
  npm run news -- --title "…" --body-file notice.txt
  npm run news -- --list [--local]
  npm run news -- --hide <id> | --unhide <id> [--local]`);
	process.exit(code);
}
