// npm run mine: asks for your board's name, a line about it, a made up username and three posts,
// then writes theme/mine.json and fills your board again. Enter keeps what's already there.
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";
import { reset } from "./reset.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const file = path.join(root, "theme", "mine.json");
const read = (name) => JSON.parse(fs.readFileSync(path.join(root, name), "utf8"));
const theme = read("theme/theme.json");
const samples = read("options/" + theme.option + "/samples.json").records;
const members = read("theme/members.json").members;
const noun = theme.nouns.post;

let mine = read("check/mine_empty.json");
if (fs.existsSync(file)) {
  try {
    mine = read("theme/mine.json");
  } catch {
    console.log("theme/mine.json isn't valid JSON, so nothing was changed. Get your last saved one back with this line:");
    console.log("git checkout HEAD -- theme/mine.json");
    process.exit(1);
  }
}
const before = JSON.stringify(mine);

// Answers are read line by line, so a paste of several lines works too.
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const waiting = [];
const ready = [];
let closed = false;
rl.on("line", (line) => (waiting.length ? waiting.shift()(line) : ready.push(line)));
rl.on("close", () => {
  closed = true;
  while (waiting.length) waiting.shift()(null);
});
async function ask(question) {
  process.stdout.write(question + " ");
  const line = ready.length ? ready.shift() : closed ? null : await new Promise((resolve) => waiting.push(resolve));
  if (line === null) {
    console.log("\nStopped before the end, so nothing was saved. Type npm run mine to start again.");
    process.exit(1);
  }
  return line.trim();
}

// Asks until the answer fits. problem gives back a sentence, or null when it's fine.
async function askFor(label, now, problem) {
  const old = String(now || "").trim();
  const keep = old !== "" && problem(old) === null;
  if (keep) console.log("Now: " + old);
  for (;;) {
    const answer = await ask(label + (keep ? ", or Enter to keep it:" : ":"));
    if (answer === "" && keep) return old;
    const wrong = answer === "" ? "This one can't be empty." : problem(answer);
    if (wrong === null) return answer;
    console.log("  " + wrong);
  }
}
const size = (min, max) => (text) =>
  text.length < min
    ? "That's " + text.length + " characters. It needs at least " + min + "."
    : text.length > max
      ? "That's " + text.length + " characters. It can't be over " + max + "."
      : null;
const titleFits = size(3, 80);
const bodyFits = size(20, 600);
const taken = [...members, "practice_member", "practice_organizer"];
function usernameFits(text) {
  if (!/^[A-Za-z0-9_]{3,20}$/.test(text)) return "Use 3 to 20 letters, digits or _, with no spaces. Make one up, never an email.";
  return taken.includes(text) ? "Somebody on this board has that name already. Make up another one." : null;
}
const list = theme.categories.map((c, i) => i + 1 + " " + c).join(", ");
const pick = (text) => theme.categories[Number(text) - 1] || theme.categories.find((c) => c.toLowerCase() === text.toLowerCase());
const categoryFits = (text) => (pick(text) ? null : "Type a number from 1 to " + theme.categories.length + ".");

async function askPost(i, old) {
  const has = Boolean(old && String(old.title || "").trim());
  console.log("\nYour " + noun + " " + (i + 1) + " of 3");
  const post = has ? { ...old } : {};
  if (!has) {
    let title = null;
    let hinted = i > 0;
    if (i > 0) console.log("Enter takes a sample.");
    while (title === null) {
      const answer = await ask("Title, 3 to 80 characters:");
      if (answer === "" && hinted) {
        console.log("  Took the sample: " + samples[i].title);
        return { ...samples[i] };
      }
      if (answer === "") {
        console.log("  This one should be yours. Type a title, or press Enter again to take a sample.");
        hinted = true;
        continue;
      }
      const wrong = titleFits(answer);
      if (wrong) console.log("  " + wrong);
      else title = answer;
    }
    post.title = title;
  } else {
    post.title = await askFor("Title, 3 to 80 characters", post.title, titleFits);
  }
  post.body = await askFor("Body, 20 to 600 characters", post.body, bodyFits);
  post.category = pick(await askFor("Category, " + list, post.category, categoryFits));
  return post;
}

console.log("Make up every name here. No real names, no school, no town.\n");
mine.product_name = await askFor("Your board's name, 3 to 40 characters", mine.product_name, size(3, 40));
mine.tagline = await askFor("One line about it, up to 80 characters", mine.tagline, size(1, 80));
mine.username = await askFor("A made up username, 3 to 20 letters, digits or _", mine.username, usernameFits);
const records = Array.isArray(mine.records) ? mine.records : [];
for (let i = 0; i < 3; i++) records[i] = await askPost(i, records[i]);
mine.records = records;
rl.close();
console.log("");

if (JSON.stringify(mine) !== before) fs.writeFileSync(file, JSON.stringify(mine, null, 2) + "\n");
else console.log("Nothing changed in theme/mine.json.");
if (!reset()) process.exit(1);
const { db } = await import("../server/db.js");
const shown = db.prepare("SELECT COUNT(*) AS n FROM posts WHERE status = 'shown'").get().n;
console.log("Done. " + mine.product_name + " shows " + shown + " " + theme.nouns.posts + ". Refresh your board.");
process.exit(0);
