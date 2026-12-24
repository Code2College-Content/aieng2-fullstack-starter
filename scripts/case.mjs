// npm run case "my printer says offline" 1       this question should get post 1 first
// npm run case "how do I bake bread" none        no post answers this one
// npm run case ten "reset" 3                     puts it with the ten, the practice cases
// npm run case mine "the cord is loose" 101      puts it with your five
// With neither word it joins your five, until they're full or keyword search has its first score.
// After that it joins the ten. Cases are kept in theme/mine.json, the two sets apart.
import fs from "node:fs";
import path from "node:path";
import { root, readJson, loadCases, isNone, evalRows, isFinal, FIVE } from "./evalset.mjs";

const args = process.argv.slice(2);
const said = args.length > 2 && ["ten", "mine"].includes(args[0]) ? args.shift() : null;
const [q = "", expectArg = ""] = args;
const stop = (text) => {
  console.log(text);
  process.exit(1);
};
if (q.trim().length < 2 || !(isNone(expectArg) || /^\d+$/.test(expectArg)) || args.length > 2)
  stop('Use it like this: npm run case "your question" 4   (or none). Keep the quotes around the question.');
const mineFile = path.join(root, "theme", "mine.json");
const mine = readJson(mineFile, null);
if (!mine) stop("theme/mine.json is missing or isn't valid JSON. The last thing you typed in it is the place to look.");

const cases = loadCases();
if (cases.all.some((c) => String(c.q).trim().toLowerCase() === q.trim().toLowerCase())) stop("That question is already a case. Write a different one.");

const rows = evalRows();
const hasBaseline = rows.some((r) => /^Baseline/.test(r.version));
const full = cases.five.length >= FIVE;
const set = said || (hasBaseline || full ? "ten" : "mine");
if (set === "mine" && full) stop('Your five are full. To put it with the ten: npm run case ten "' + q.trim() + '" ' + expectArg);
if (set === "mine" && rows.some(isFinal)) stop("Your five are scored already, so nothing joins them now. To put it with the ten, start with: npm run case ten");

let expect = isNone(expectArg) ? "NONE" : Number(expectArg);
let copied = null;
if (expect !== "NONE") {
  const posts = readJson(path.join(root, "theme", "posts.json"), { posts: [] }).posts;
  const own = Array.isArray(mine.records) ? mine.records : [];
  const shipped = posts.find((p) => p.id === expect);
  if (shipped && (shipped.status || "shown") !== "shown") stop("Post " + expect + " is hidden, so no search returns it to a visitor. Pick another post.");
  if (!shipped && !(own[expect - 101] && own[expect - 101].title)) {
    // A post written on the page lives only in the database, and a reset takes it out.
    // So it's copied into mine.json, where every reset keeps it, and the case expects its new number.
    let row = null;
    try {
      const { db } = await import("../server/db.js");
      row = db.prepare("SELECT title, body, category, tag FROM posts WHERE id = ?").get(expect);
      db.close();
    } catch {
      row = null;
    }
    if (!row) stop("There's no post with that number. Type npm run lines to see them, or use none.");
    copied = { title: row.title, body: row.body, category: row.category, ...(row.tag ? { tag: row.tag } : {}) };
    while (own.length && !(own[own.length - 1] && own[own.length - 1].title)) own.pop();
    mine.records = [...own, copied];
    expect = 100 + mine.records.length;
  }
}

const key = set === "mine" ? "my_five" : "added_to_ten";
mine[key] = [...(Array.isArray(mine[key]) ? mine[key] : []), { q: q.trim(), expect }];
fs.writeFileSync(mineFile, JSON.stringify(mine, null, 2) + "\n");

if (copied) {
  console.log("Post " + expectArg + " was written on the page, and a reset would take it out. It's in your mine.json now, as post " + expect + ".");
  const { reset } = await import("./reset.mjs");
  reset();
  console.log("The board was reset, so your passwords are new. The case expects post " + expect + ".");
}
const now = loadCases();
const count = (n) => n + (n === 1 ? " case" : " cases");
console.log("Added to " + (set === "mine" ? "your five" : "the ten") + ". The ten hold " + count(now.ten.length) + ".");
console.log(now.five.length >= FIVE ? "Your five are full: " + now.all.length + " cases in all." : "Your five hold " + count(now.five.length) + ".");
process.exit(0);
