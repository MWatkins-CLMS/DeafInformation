// Gives every script and style sheet in docs/index.html a version tag (?v=...) taken from its content,
// so browsers fetch a file again as soon as it changes. Without this, GitHub Pages lets browsers reuse
// old copies for up to 10 minutes, and visitors keep seeing the previous version after an update.
//
// Run before committing website changes:   node docs/tools/stamp-versions.mjs
// (docs/tools/export-data.mjs runs it too.) Running it again with no changes leaves index.html as it is.
//
// The JavaScript modules import each other ("./ui.js"); an import map in index.html points each of those
// addresses at its tagged version, so the imports themselves need no tags.

import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, relative, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const docs = join(dirname(fileURLToPath(import.meta.url)), "..");
const tag = (file) => createHash("sha256").update(readFileSync(join(docs, file))).digest("hex").slice(0, 10);
const url = (file) => `${file}?v=${tag(file)}`;

const modules = (function walk(dir) {
	return readdirSync(join(docs, dir), { withFileTypes: true }).flatMap((e) =>
		e.isDirectory() ? walk(join(dir, e.name)) : e.name.endsWith(".js") ? [relative(docs, join(dir, e.name)).replaceAll("\\", "/")] : []);
})("js").sort();

const importMap = JSON.stringify({ imports: Object.fromEntries(modules.map((m) => [`./${m}`, `./${url(m)}`])) }, null, "\t")
	.replace(/\n/g, "\n\t");

const indexPath = join(docs, "index.html");
let html = readFileSync(indexPath, "utf8");
const before = html;
const replace = (re, value, what) => {
	if (!re.test(html)) throw new Error(`index.html: can't find ${what}`);
	html = html.replace(re, value);
};
replace(/<script type="importmap">[\s\S]*?<\/script>/, `<script type="importmap">\n\t${importMap}\n\t</script>`, "the import map");
replace(/href="css\/style\.css(\?v=\w+)?"/, `href="${url("css/style.css")}"`, "css/style.css");
replace(/src="js\/app\.js(\?v=\w+)?"/, `src="${url("js/app.js")}"`, "js/app.js");

if (html === before) console.log("index.html: versions already up to date");
else {
	writeFileSync(indexPath, html);
	console.log(`index.html: versions updated (${modules.length} scripts + style sheet)`);
}
