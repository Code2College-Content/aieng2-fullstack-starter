// npm run checkpoint s05: opens the session 5 checkpoint in place.
// 1. Saves your current work to a side branch named for the checkpoint (nothing is lost).
// 2. Replaces client/, server/ and test/ with the checkpoint.
// 3. Leaves your carry set alone: theme/ (with mine.json and your cases), SPEC.md, EVAL.md, NOTES.md and README.md.
// 4. Writes the marker that makes later check lines say start=cp05.
// 5. From s08 on it makes the tag v1 if you have none, and from s15 on the tag v2.
// 6. Fills your board again, and prints your fresh practice sign ins.
// 7. From s12 on it says which scores your EVAL.md is missing, and the lines that write them.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { FIVE, evalRows, isFinal, loadCases, readJson } from "./evalset.mjs";
import { reset } from "./reset.mjs";
import { gitIdentity, knowsYouNow } from "./setup.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = (process.argv[2] || "").toLowerCase();
const match = arg.match(/^s?(\d{1,2})$/);
const valid = [1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15, 16];
if (!match || !valid.includes(Number(match[1]))) {
  console.log("Name a working session: npm run checkpoint s05 (there's no checkpoint for sessions 9 and 17).");
  process.exit(1);
}
const n = Number(match[1]);
const nn = String(n).padStart(2, "0");
const git = (args, opts = {}) => execFileSync("git", args, { cwd: root, encoding: "utf8", ...opts }).trim();
const DIRS = ["client", "server", "test"];
const KEEP = { client: ["node_modules"], server: ["node_modules", "data", "ai"], test: [] };

// The checkpoint has to be there before anything of yours moves.
const packed = path.join(root, "check", "checkpoints", "s" + nn);
if (!fs.existsSync(packed) && git(["tag", "--list", "s" + nn]) === "") {
  console.log("No checkpoint s" + nn + " was found in check/checkpoints, so nothing changed.");
  process.exit(1);
}
// Both commits below carry Git's name for your saves. A new laptop gets it the way npm run save does.
const who = gitIdentity();
if (!who) {
  console.log("Git has no name for your saves on this computer yet, so nothing changed.");
  console.log("Type npm run ready and fix what it says, then run npm run checkpoint s" + nn + " again.");
  process.exit(1);
}
if (who.isNew) console.log(knowsYouNow(who));

// 1. Save current work to a side branch without moving your own branch.
const index = path.join(os.tmpdir(), "c2c-cp-index-" + process.pid);
try {
  fs.copyFileSync(path.join(root, ".git", "index"), index);
} catch {
  // a fresh repository has no index yet
}
const env = { ...process.env, GIT_INDEX_FILE: index };
git(["add", "-A"], { env });
const tree = git(["write-tree"], { env });
const head = git(["rev-parse", "HEAD"]);
const side = git(["commit-tree", tree, "-p", head, "-m", "My work before checkpoint s" + nn], { env });
let branch = "before-cp" + nn;
let k = 2;
while (git(["branch", "--list", branch]) !== "") branch = "before-cp" + nn + "-" + k++;
git(["branch", branch, side]);
fs.rmSync(index, { force: true });
console.log("Your work is kept on the branch " + branch + ".");

// 2. Replace client/, server/ and test/ with the checkpoint. The model files in server/ai/model stay.
for (const dir of DIRS) {
  fs.mkdirSync(path.join(root, dir), { recursive: true });
  for (const entry of fs.readdirSync(path.join(root, dir))) {
    if (!KEEP[dir].includes(entry)) fs.rmSync(path.join(root, dir, entry), { recursive: true, force: true });
  }
  const ai = path.join(root, "server", "ai");
  if (dir === "server" && fs.existsSync(ai)) {
    for (const entry of fs.readdirSync(ai)) {
      if (entry !== "model" && entry !== "shipped_vectors.json") fs.rmSync(path.join(ai, entry), { recursive: true, force: true });
    }
  }
}
if (fs.existsSync(packed)) {
  for (const dir of DIRS) fs.cpSync(path.join(packed, dir), path.join(root, dir), { recursive: true });
} else {
  // The reference repository: Git writes the tag's files itself, the same on Windows as on a Mac.
  git(["restore", "--source", "s" + nn, "--worktree", "--", ...DIRS, ":(exclude)server/ai/model", ":(exclude)server/ai/shipped_vectors.json"]);
}

// 4. The marker.
fs.writeFileSync(path.join(root, ".checkpoint"), "cp" + nn + "\n");

// 5. Save the restored state, and make the version tags later checks read.
git(["add", "-A"]);
if (git(["diff", "--cached", "--name-only"]) !== "") git(["commit", "-q", "-m", "Open the session " + n + " checkpoint"]);
for (const [from, tag] of [[8, "v1"], [15, "v2"]]) {
  if (n >= from && git(["tag", "--list", tag]) === "") {
    git(["tag", tag]);
    console.log("Made the tag " + tag + " on the checkpoint.");
  }
}

// 6. A restore changes the code that made the stored passwords and vectors, so the board is filled again.
reset();
console.log("The session " + n + " checkpoint is open. Your theme folder, SPEC.md, EVAL.md, NOTES.md and README stay as they were.");
if (n >= 14) console.log("It carries extension a, Best of both. Your own extension's code is on the branch " + branch + ".");

// 7. EVAL.md and the cases are yours, so a checkpoint never writes them. These lines do.
function missingLines() {
  const rows = evalRows();
  const { added, five } = loadCases();
  const has = (test) => rows.some(test);
  const ai = (r) => /^AI part/.test(r.version);
  const marked = (r) => /\b(kept|undone)\b/i.test(r.changed);
  const from = "from checkpoint s" + nn;
  const out = [];
  if (five.length < FIVE) out.push('npm run case mine "your question" 4      (' + (FIVE - five.length) + " to write)");
  if (!has((r) => /^Baseline/.test(r.version))) out.push('npm run score baseline "first run"');
  if (n >= 13 && !has(ai)) out.push('npm run score ai "first run"');
  if (n === 13 && !has(marked)) out.push('npm run score ai "the floor stays at 0.30, ' + from + '"', "npm run score kept");
  if (n >= 14) {
    const hard = readJson(path.join(root, "theme", "theme.json"), {}).hard_cases || [];
    if (!added.length) for (const c of hard) out.push('npm run case ten "' + c.q + '" ' + String(c.expect).toLowerCase());
    if (!has((r) => /^fix:/i.test(r.changed) && marked(r))) out.push('npm run score ai "fix: a higher floor, ' + from + '"', "npm run score kept");
    if (!has((r) => !/^fix:/i.test(r.changed) && /extension/i.test(r.changed))) out.push('npm run score blend "extension a, ' + from + '"', "npm run score kept");
    if (!has(isFinal)) out.push("npm run score final");
    if (n >= 15 && out.length) out.push("npm run save v2 again");
  }
  return out;
}
const missing = n >= 12 ? missingLines() : [];
if (missing.length) {
  console.log("Your EVAL.md is still missing some scores. Type these, one at a time:");
  for (const line of missing) console.log("  " + line);
}
console.log("Next: run npm run dev if your app isn't running, then today's session check.");
