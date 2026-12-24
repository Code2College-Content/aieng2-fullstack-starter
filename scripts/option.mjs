// npm run option a (or b, or c): copies that theme pack into theme/ and keeps your mine.json.
// It also writes sections 1 to 5 of SPEC.md in your option's words, puts that option's sample in section 6
// when section 6 still holds a sample, keeps sections 7 and 8, and fills your board again.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { reset } from "./reset.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const key = (process.argv[2] || "").toLowerCase();
if (!["a", "b", "c"].includes(key)) {
  console.log("Pick an option: npm run option a, npm run option b or npm run option c.");
  process.exit(1);
}
const from = path.join(root, "options", key);
const to = path.join(root, "theme");
fs.mkdirSync(to, { recursive: true });
for (const name of ["theme.json", "posts.json", "members.json", "compare.json", "cases.json"]) {
  fs.copyFileSync(path.join(from, name), path.join(to, name));
}
fs.rmSync(path.join(to, "shots"), { recursive: true, force: true });
if (fs.existsSync(path.join(from, "shots"))) fs.cpSync(path.join(from, "shots"), path.join(to, "shots"), { recursive: true });
const mineFile = path.join(to, "mine.json");
if (!fs.existsSync(mineFile)) fs.copyFileSync(path.join(root, "check", "mine_empty.json"), mineFile);

const theme = JSON.parse(fs.readFileSync(path.join(to, "theme.json"), "utf8"));
let mine = {};
try {
  mine = JSON.parse(fs.readFileSync(mineFile, "utf8"));
} catch {
  mine = {};
}
const n = theme.nouns;
const words = { posts: n.posts, post: n.post, members: n.members, member: n.member, organizers: n.organizer + "s", organizer: n.organizer };
const article = (word) => (/^[aeiou]/i.test(word) ? "an" : "a");
const fill = (text) =>
  text
    .replace(/\b([aA]) \{(post|member|organizer)\}/g, (m, a, key) => {
      const art = article(words[key]);
      return (a === "A" ? art[0].toUpperCase() + art.slice(1) : art) + " " + words[key];
    })
    .replaceAll("{product}", (mine.product_name || "").trim() || theme.name)
    .replaceAll("{option}", theme.option_name)
    .replaceAll("{posts}", n.posts)
    .replaceAll("{post}", n.post)
    .replaceAll("{members}", n.members)
    .replaceAll("{member}", n.member)
    .replaceAll("{organizers}", n.organizer + "s")
    .replaceAll("{organizer}", n.organizer)
    .replaceAll("{number}", n.number)
    .replaceAll("{categories}", theme.categories.join(", "));
const provided = fill(fs.readFileSync(path.join(root, "check", "spec_provided.md"), "utf8"));
const specFile = path.join(root, "SPEC.md");
const old = fs.existsSync(specFile) ? fs.readFileSync(specFile, "utf8") : "";
const cut = old.indexOf("\n## 6.");
let rest = cut === -1 ? fs.readFileSync(path.join(root, "check", "spec_mine.md"), "utf8") : old.slice(cut + 1);

// Section 6: another option's sample makes way for this one. Your own words stay.
const samples = JSON.parse(fs.readFileSync(path.join(root, "check", "samples.json"), "utf8"));
const next = rest.indexOf("\n## 7.");
const mySix = next === -1 ? rest : rest.slice(0, next + 1);
if (Object.values(samples).some((s) => s.trim() === mySix.trim())) rest = samples[key].trimEnd() + "\n\n" + (next === -1 ? "" : rest.slice(next + 1));
fs.writeFileSync(specFile, provided.trimEnd() + "\n\n" + rest);

if (!reset()) process.exit(1);
console.log("Your board is " + theme.option_name + " now. SPEC.md uses its words too.");
const moved = (Array.isArray(mine.records) ? mine.records : []).filter((r) => r && r.title && !theme.categories.includes(r.category)).length;
if (moved) console.log(moved + " of your own " + n.posts + " had a category from the other board, so they're not on this one. Type npm run mine and pick a new one.");
