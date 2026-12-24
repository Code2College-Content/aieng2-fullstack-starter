// npm run check s04 (or npm run check freeze in session 15).
// Tests today's conditions and everything from earlier sessions, then prints one line to paste.
// It runs a private copy of your API with a throwaway database built by the reset and the index,
// so it never changes your work.
import fs from "node:fs";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { ROOT, readText, readJson, git, CheckServer, lineCode, waitFor } from "./lib.mjs";
import { readAiPart, sameAsSample, specFlag, readExtension, readLimits, readShowcase, readEval } from "./spec.mjs";
import { safeScan, stackCheck } from "./scan.mjs";

const COURSE = "aieng2_fullstack";

// Session plan: the milestone, and today's counted conditions.
const SESSIONS = {
  1: { m: 1, today: ["run", "console", "route", "spaces"] },
  2: { m: 1, today: ["ac1", "option", "mine", "filter"] },
  3: { m: 2, today: ["kitb2", "indexed", "ranked"] },
  4: { m: 2, today: ["ac2", "ac3", "salted"] },
  5: { m: 3, today: ["search", "params"] },
  6: { m: 3, today: ["ac4", "author", "change", "remove"] },
  7: { m: 4, today: ["kitb4", "ap", "aprows", "own"] },
  8: { m: 4, today: ["ac6", "ac7", "ac8"] },
  10: { m: 5, today: ["kitb5", "answers", "hidden"] },
  11: { m: 5, today: ["fallback", "onsave", "both5"] },
  12: { m: 6, today: ["kitb6", "cases", "run1"] },
  13: { m: 6, today: ["run2", "pinned", "tried"] },
  14: { m: 6, today: ["grew", "fix", "e1", "scored", "final"] },
  15: { m: 7, today: ["trouble", "depth", "clean", "marked", "limits"] },
  16: { m: 8, today: ["shot", "numbers", "block", "frozen"] },
};
const SESSION_LIST = Object.keys(SESSIONS).map(Number);
const KIT_FOR = { 1: null, 3: "kitb2", 5: "weights", 7: "kitb4", 10: "kitb5", 12: "kitb6" };

// The session and the step on its page each sentence points at. Change a page's steps, change them here.
const STEP = {
  run: [1, 1], console: [1, 1], route: [1, 3], spaces: [1, 4],
  option: [2, 1], mine: [2, 1], filter: [2, 2],
  dot: [3, 1], similarity: [3, 2], indexed: [3, 3], ranked: [3, 3],
  hash: [4, 1], signin: [4, 2],
  oneword: [5, 1], words: [5, 2],
  ac4: [6, 2], author: [6, 2], change: [6, 3], remove: [6, 4],
  retrieve: [7, 1], spec: [7, 3],
  ac7: [8, 1], ac8: [8, 2],
  guard: [10, 1], answers: [10, 3], hidden: [10, 4],
  fallback: [11, 1], onsave: [11, 2], both5: [11, 3],
  passes: [12, 1], cases: [12, 2], fifth: [12, 3], run1: [12, 4], extension: [12, 5],
  run2: [13, 1], pinned: [13, 2], tried: [13, 3],
  grew: [14, 1], fix: [14, 2], e1: [14, 3], scored: [14, 3], final: [14, 4],
  late: [15, 1], trouble: [15, 2], limits: [15, 3], freeze: [15, 5],
  shot: [16, 1], numbers: [16, 2], block: [16, 3], frozen: [16, 5],
};
const at = (id) => "Look at session " + STEP[id][0] + ", step " + STEP[id][1] + ".";

// Session 6 and session 13 both print change.
const label = (id) => (id === "tried" ? "change" : id);

const OWNER = {};
for (const s of SESSION_LIST) for (const c of SESSIONS[s].today) if (!(c in OWNER)) OWNER[c] = s;

function usage() {
  console.log("Run it with a session number, for example: npm run check s04 (or npm run check freeze)");
  process.exit(1);
}

const arg = (process.argv[2] || "").toLowerCase();
let session;
if (arg === "freeze") session = 15;
else if (/^s?\d{1,2}$/.test(arg)) session = Number(arg.replace("s", ""));
else usage();
if (!SESSIONS[session]) {
  console.log(session === 9 || session === 17 ? "Session " + session + " is a show session. There's no check today." : "There's no check for that session.");
  process.exit(1);
}

// On a new computer the packages come with the first npm run dev.
if (!["vite", "jsdom", "better-sqlite3", "@huggingface/transformers"].every((name) => fs.existsSync(path.join(ROOT, "node_modules", name, "package.json")))) {
  console.log("The packages your app needs aren't on this computer yet. Type npm run dev once, then run the check again.");
  process.exit(1);
}
const { default: Database } = await import("better-sqlite3");
const { Pages } = await import("./page.mjs");
// import() needs a file:// address on Windows (C:\... isn't one), so every file of the app goes through this.
const load = (...parts) => import(pathToFileURL(path.join(ROOT, ...parts)).href);

// ---------------------------------------------------------------- the product's data
const theme = readJson("theme/theme.json") || {};
const pack = readJson("theme/posts.json") || { posts: [] };
const mine = readJson("theme/mine.json");
const nouns = theme.nouns || { post: "post", posts: "posts" };
const compare = (readJson("theme/compare.json") || { inputs: [] }).inputs || [];
const shippedCases = readJson("theme/cases.json") || [];
const listOf = (from, name) => (from && Array.isArray(from[name]) ? from[name] : []);
const myFive = listOf(mine, "my_five");
const theTen = [...shippedCases, ...listOf(mine, "added_to_ten")];
const allCases = [...theTen, ...myFive];
const notes = []; // sentences that don't count against anything
const productName = (mine && mine.product_name && mine.product_name.trim()) || theme.name || "";
const samples = Object.values(readJson("check/samples.json") || {});

const server = new CheckServer();
const pages = new Pages(server);
const cache = new Map();
let serverUp = false;

const pass = (value) => ({ ok: true, value });
const fail = (msg, value) => ({ ok: false, msg, value });

function rows(sql, params = []) {
  const db = new Database(server.dbFile, { readonly: true });
  try {
    return db.prepare(sql).all(...params);
  } finally {
    db.close();
  }
}
function write(sql, params = []) {
  const db = new Database(server.dbFile);
  try {
    return db.prepare(sql).run(...params);
  } finally {
    db.close();
  }
}
const postCount = () => rows("SELECT COUNT(*) AS n FROM posts")[0].n;
const removePost = (id) => {
  if (id) write("DELETE FROM posts WHERE id = ?", [id]);
};

async function bootServer() {
  const seedError = server.reset();
  if (seedError) return fail("Your database couldn't be built: " + String(seedError).slice(0, 140));
  serverUp = await server.start();
  if (!serverUp) {
    // On Windows Node ends these lines with \r\n, and a path may have \ in it.
    const lines = server.log.split(/\r?\n/);
    const first = lines.find((l) => /error/i.test(l)) || lines[0] || "";
    const place = server.log.replace(/\\/g, "/").match(/(server\/[\w\/-]+\.js):(\d+)/);
    const syntax = first.match(/^\s*SyntaxError:\s*(.*)$/);
    if (place && syntax) return fail(mistakeSentence(place[1], place[2], syntax[1]));
    return fail("Your server didn't start. Its first error: " + first.trim().slice(0, 140) + (place ? ". It's in " + place[1] + ", line " + place[2] + "." : ""));
  }
  return pass();
}

// A file of yours that can't run at all, like a missing bracket or a name declared twice: the file,
// the line and the error's own words. "" when the error didn't come from one of your files.
function fileMistake(error) {
  const plain = (text) => String(text || "").replace(/\x1b\[[0-9;]*m/g, "");
  const first = (error && Array.isArray(error.errors) && error.errors[0]) || error || {};
  const message = plain(first.message || error);
  const all = message + "\n" + plain(error && error.stack);
  const yours = (file) => {
    const rel = path.relative(ROOT, path.resolve(ROOT, String(file))).split(path.sep).join("/");
    return /^(client\/src|server|theme|test)\//.test(rel) && !rel.includes("node_modules/") ? rel : "";
  };
  let file = "";
  let line = "";
  const boxed = all.match(/─\[\s*([^\s\]]+):(\d+):\d+\s*\]/); // Vite's box names it: ╭─[ client/src/App.jsx:12:2 ]
  if (boxed && yours(boxed[1])) [file, line] = [yours(boxed[1]), boxed[2]];
  else if (first.loc && first.loc.file && yours(first.loc.file)) [file, line] = [yours(first.loc.file), first.loc.line];
  else {
    // Mac and Linux paths, Windows paths (C:\... or C:/...) and file:// addresses.
    for (const m of all.matchAll(/(file:\/\/)?((?:\/?[A-Za-z]:)?[\\/][^\s:()'"]+):(\d+)/g)) {
      let where = m[2];
      if (m[1]) {
        where = where.replace(/^\/([A-Za-z]:)/, "$1");
        try {
          where = decodeURIComponent(where);
        } catch {
          // not an encoded address
        }
      }
      if (yours(where)) {
        [file, line] = [yours(where), m[3]];
        break;
      }
    }
  }
  // Node doesn't say where a file it imported has a syntax error. node --check on each server file does.
  if (!file && error && error.name === "SyntaxError") [file, line] = syntaxPlace();
  if (!file) return "";
  const said = message.split("\n").map((l) => l.trim()).filter(Boolean);
  return mistakeSentence(file, line, (said.find((l) => /^\[[A-Z_]+\]/.test(l)) || said.find((l) => !/^Transform failed/.test(l)) || "").replace(/^\[[A-Z_]+\]\s*/, ""));
}

// The same sentence for a page file and a server file: the file, the line and the error's own words.
function mistakeSentence(file, line, words) {
  words = String(words || "").trim().replace(/[.:]$/, "").slice(0, 120);
  return file + " has a mistake on line " + line + (words ? ": " + words : "") + ". Fix it and save, then run the check again.";
}

function syntaxPlace() {
  const files = [];
  const look = (dir) => {
    for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
      const rel = dir + "/" + entry.name;
      if (entry.isDirectory() && !["node_modules", "data", "model"].includes(entry.name)) look(rel);
      else if (entry.isFile() && /\.(js|mjs)$/.test(entry.name)) files.push(rel);
    }
  };
  look("server");
  for (const rel of files) {
    const r = spawnSync(process.execPath, ["--check", rel], { cwd: ROOT, encoding: "utf8" });
    const place = r.status !== 0 && (r.stderr || "").match(/^(.*?):(\d+)\s*$/m);
    if (place) return [rel, place[2]];
  }
  return ["", ""];
}

async function view(options = {}) {
  const v = await pages.render(options);
  if (!options.noSettle) await v.settle();
  return v;
}

const goodPost = (tag) => ({
  title: "Check post " + tag,
  body: "A post the session check writes and removes again, " + tag + ".",
  category: (theme.categories || [])[0],
  author_name: "Check",
});

// Sends a write that may need a sign in (from session 6 on): first as a visitor, then as the member.
async function writeAs(method, url, body) {
  let r = await server.api(method, url, body);
  if (r.status === 401) r = await server.api(method, url, body, { as: "member" });
  return r;
}

// ---------------------------------------------------------------- the check's own reading of the rules
function keywordExpected(q) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = rows("SELECT id, title, body, helped, created_at FROM posts WHERE status = 'shown'");
  const has = (text, w) => String(text).toLowerCase().includes(w);
  return shown
    .filter((r) => words.every((w) => has(r.title, w) || has(r.body, w)))
    .map((r) => ({ ...r, inTitle: words.every((w) => has(r.title, w)) ? 1 : 0 }))
    .sort((a, b) => b.inTitle - a.inTitle || b.helped - a.helped || b.created_at - a.created_at || b.id - a.id)
    .slice(0, 10)
    .map((r) => r.id);
}

let testRun = null;
function parseTap(out) {
  const num = (k) => {
    const m = out.match(new RegExp("^# " + k + " (\\d+)", "m"));
    return m ? Number(m[1]) : 0;
  };
  const tests = [];
  for (const m of out.matchAll(/^\s*(not ok|ok) \d+ - (.*?)(\s+# (TODO|SKIP).*)?$/gm)) {
    tests.push({ ok: m[1] === "ok", name: m[2].trim(), todo: Boolean(m[3]) });
  }
  return { pass: num("pass"), fail: num("fail"), todo: num("todo"), tests, out };
}
function runTests(files = ["test/*.test.js"], extraEnv = {}) {
  const r = spawnSync(process.execPath, ["--test", "--test-reporter=tap", ...files], {
    cwd: ROOT,
    encoding: "utf8",
    env: { ...process.env, ...extraEnv },
    timeout: 120000,
  });
  return parseTap((r.stdout || "") + (r.stderr || ""));
}
// npm test, started in the background so it runs while the other conditions are tested.
function startSuite() {
  if (testRun) return testRun;
  testRun = new Promise((resolve) => {
    let out = "";
    const child = spawn(process.execPath, ["--test", "--test-reporter=tap", "test/*.test.js"], { cwd: ROOT, env: process.env });
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    child.on("close", () => resolve(parseTap(out)));
  });
  return testRun;
}
async function suite() {
  return startSuite();
}

// The student's own finished test in test/mine.test.js that expects a 401 or a 403.
function mineTestExpects() {
  const text = readText("test/mine.test.js") || "";
  const blocks = text.split(/\ntest\(/).slice(1);
  return blocks.some((b) => !/\{\s*todo\s*:/.test(b.split("\n")[0]) && /(401|403)/.test(b) && /assert\./.test(b));
}

// ---------------------------------------------------------------- conditions
const C = {};

C.run = async () => {
  if (!serverUp) return fail("Your server doesn't answer at /api/health. Run npm run dev and read the first red line. " + at("run"));
  const health = await server.api("GET", "/api/health");
  if (health.status !== 200 || !health.json || health.json.ok !== true) return fail("/api/health answered " + health.status + ", not {\"ok\": true}. " + at("run"));
  const v = await view();
  try {
    if (v.crash) return fail("Your page didn't start: " + String(v.crash.message).slice(0, 120) + ". " + at("run"));
    if (!v.doc.querySelector(".header")) return fail("Your page shows no header. Read the first red line in the terminal. " + at("run"));
  } finally {
    v.close();
  }
  return pass();
};

C.console = async () => {
  const v = await view();
  try {
    const errors = v.errors.filter((e) => !/Download the React DevTools/.test(e));
    if (errors.length) return fail("Your page reported " + errors.length + " console error(s). The first: " + errors[0].split("\n")[0].slice(0, 120));
  } finally {
    v.close();
  }
  return pass();
};

C.route = async () => {
  const before = postCount();
  const short = await writeAs("POST", "/api/posts", { ...goodPost("short"), title: "ab" });
  if (short.status !== 400) return fail("A title of 2 characters got " + short.status + ". Expected 400 and the title message. " + at("route"));
  const good = await writeAs("POST", "/api/posts", goodPost("good"));
  if (good.status !== 201 || !good.json || !good.json.id) return fail("A good post got " + good.status + ". Expected 201 and the saved row with its id. " + at("route"));
  const after = postCount();
  removePost(good.json.id);
  if (after !== before + 1) return fail("Saving one post changed the post count by " + (after - before) + ". Expected 1. " + at("route"));
  return pass();
};

C.spaces = async () => {
  const r = await writeAs("POST", "/api/posts", { ...goodPost("spaces"), title: "     " });
  if (r.status === 201 && r.json) removePost(r.json.id);
  if (r.status !== 400) return fail("A title made of five spaces got " + r.status + ". Expected 400: cut the outside spaces off before the length tests. " + at("spaces"));
  return pass();
};

C.ac1 = async () => {
  const run = await once("run");
  if (!run.ok) return run;
  return once("console");
};

C.option = async () => {
  if (!["a", "b", "c"].includes(theme.option)) return fail("theme/ doesn't hold an option yet. Run npm run option a, b or c. " + at("option"));
  const original = readJson(path.join("options", theme.option, "posts.json"));
  if (!original || JSON.stringify(original) !== JSON.stringify(pack))
    return fail("theme/posts.json isn't the same as option " + theme.option + "'s. Run npm run option " + theme.option + " again. " + at("option"));
  return pass();
};

function goodRecords() {
  const cats = theme.categories || [];
  return ((mine && mine.records) || []).filter(
    (r) => r && typeof r.title === "string" && r.title.trim().length >= 3 && r.title.length <= 80 &&
      typeof r.body === "string" && r.body.trim().length >= 20 && r.body.length <= 600 && cats.includes(r.category)
  );
}

C.mine = async () => {
  if (mine === undefined) return fail("theme/mine.json isn't valid JSON. Get it back with git checkout HEAD -- theme/mine.json, then run npm run mine. " + at("mine"));
  if (!mine) return fail("theme/mine.json is missing. Run npm run mine. " + at("mine"));
  const name = (mine.product_name || "").trim();
  if (name.length < 3 || name.length > 40) return fail("Your board's name is " + name.length + " characters. It should be 3 to 40. Run npm run mine. " + at("mine"));
  const tagline = (mine.tagline || "").trim();
  if (tagline.length < 1 || tagline.length > 80) return fail("Your tagline is " + tagline.length + " characters. It should be 1 to 80. Run npm run mine. " + at("mine"));
  const user = (mine.username || "").trim();
  if (!/^[A-Za-z0-9_]{3,20}$/.test(user)) return fail("Your username should be 3 to 20 letters, digits or _, made up, with no @. Run npm run mine. " + at("mine"));
  const good = goodRecords();
  if (good.length < 3)
    return fail("Your board has " + good.length + " complete " + nouns.posts + " of yours. It needs 3. Run npm run mine: Enter at " + nouns.post + " 2 and 3 takes a sample. " + at("mine"));
  return pass();
};

C.filter = async () => {
  for (const cat of theme.categories || []) {
    const r = await server.api("GET", "/api/posts?category=" + encodeURIComponent(cat));
    if (r.status !== 200 || !Array.isArray(r.json)) return fail("/api/posts?category=" + cat + " answered " + r.status + ". " + at("filter"));
    const want = rows("SELECT id FROM posts WHERE status = 'shown' AND category = ? ORDER BY created_at DESC, id DESC", [cat]).map((x) => x.id);
    const got = r.json.map((p) => p.id);
    if (r.json.some((p) => p.category !== cat)) return fail("/api/posts?category=" + cat + " returned a post from another category. " + at("filter"));
    if (got.length !== want.length) return fail("/api/posts?category=" + cat + " returned " + got.length + " " + nouns.posts + ". The database has " + want.length + " shown in it. " + at("filter"));
    if (got.join(",") !== want.join(",")) return fail("/api/posts?category=" + cat + " isn't newest first. " + at("filter"));
  }
  const all = await server.api("GET", "/api/posts");
  const shown = rows("SELECT COUNT(*) AS n FROM posts WHERE status = 'shown'")[0].n;
  if (!Array.isArray(all.json) || all.json.length !== shown) return fail("/api/posts with no category should list all " + shown + " shown " + nouns.posts + ". " + at("filter"));
  const sneaky = await server.api("GET", "/api/posts?category=" + encodeURIComponent("x' OR '1'='1"));
  if (sneaky.status !== 200 || !Array.isArray(sneaky.json) || sneaky.json.length !== 0)
    return fail("A category with a quote in it changed your query. The category has to go in through a placeholder (?). " + at("filter"));
  return pass();
};

// Session 1: the app runs. Session 2: the board has a name of its own too.
function setupFlag(runOk) {
  if (!runOk) return "no";
  if (session === 1) return "ok";
  if (!mine) return "no";
  const name = (mine.product_name || "").trim();
  return name.length >= 3 && name !== theme.name ? "ok" : "no";
}

async function kitRow(name) {
  const { runKit } = await import(pathToFileURL(path.join(ROOT, "server", "ai", "kit_check.js")).href + "?t=" + Date.now());
  const all = await runKit();
  return all.find((r) => r.name === name);
}
async function kitCondition(names) {
  for (const name of names) {
    let row;
    try {
      row = await kitRow(name);
    } catch (error) {
      return fail(fileMistake(error) || "server/ai/kit.js didn't load: " + String(error.message).split("\n")[0].slice(0, 120) + ". " + at(name in STEP ? name : "freeze"));
    }
    if (!row || !row.written) return fail(name + " isn't written yet. Run npm run kit. " + at(name in STEP ? name : "freeze"));
    const bad = row.lines.find((l) => !l.ok);
    if (bad) return fail(bad.label + " gave " + bad.got + ". The known answer is " + bad.want + ". Run npm run kit. " + at(name in STEP ? name : "freeze"));
  }
  return pass();
}
C.kitb2 = () => kitCondition(["dot", "similarity"]);
C.weights = () => kitCondition(["weights"]);
C.kitb4 = () => kitCondition(["retrieve"]);
C.kitb5 = () => kitCondition(["guard"]);
C.kitb6 = () => kitCondition(["passes"]);

C.indexed = async () => {
  const missing = rows("SELECT id FROM posts WHERE status = 'shown' AND id NOT IN (SELECT post_id FROM post_vectors)");
  if (missing.length) return fail(missing.length + " shown " + nouns.posts + " have no vector after npm run index, the first is " + missing[0].id + ". " + at("indexed"));
  return pass();
};

C.ranked = async () => {
  const k = await once("kitb2");
  if (!k.ok) return fail("Your similarity has to pass its known answers first. Run npm run kit. " + at("similarity"));
  const { embed } = await load("server", "ai", "embed.js");
  const kit = await import(pathToFileURL(path.join(ROOT, "server", "ai", "kit.js")).href + "?t=" + Date.now());
  const q = await embed(theme.sample_question);
  const scored = rows("SELECT posts.id, post_vectors.vector FROM posts JOIN post_vectors ON post_vectors.post_id = posts.id WHERE posts.status = 'shown'")
    .map((r) => ({ id: r.id, sim: kit.similarity(q, JSON.parse(r.vector)) }))
    .sort((a, b) => b.sim - a.sim);
  if (!scored.length || scored[0].id !== theme.sample_expect)
    return fail("For \"" + theme.sample_question + "\" your ranking puts " + (scored[0] ? scored[0].id : "nothing") + " first. Expected " + theme.sample_expect + ". " + at("ranked"));
  return pass();
};

// Two accounts made with one password, kept for ac2, salted and d2.
let twins = null;
async function makeTwins() {
  if (twins) return twins;
  const password = "practice-pass-check";
  const a = await server.api("POST", "/api/signup", { username: "check_twin_a", password });
  const b = await server.api("POST", "/api/signup", { username: "check_twin_b", password });
  const stored = rows("SELECT username, password_hash FROM users WHERE username IN ('check_twin_a', 'check_twin_b') ORDER BY username");
  twins = { a, b, stored, password };
  return twins;
}

C.ac2 = async () => {
  const t = await makeTwins();
  if (t.a.status !== 201) return fail("Sign up with a new username and an 8 character password answered " + t.a.status + ". Expected 201. " + at("hash"));
  const row = t.stored.find((r) => r.username === "check_twin_a");
  if (!row) return fail("Sign up answered 201 but no row is in users. " + at("hash"));
  if (row.password_hash.includes(t.password)) return fail("users.password_hash holds the password itself. Store a hash. " + at("hash"));
  if (!/^[0-9a-f]{32}:[0-9a-f]{64,}$/.test(row.password_hash)) return fail("users.password_hash should be the salt and the hash as hex joined by one colon. " + at("hash"));
  return pass();
};

C.ac3 = async () => {
  const member = server.account("member");
  if (!member) return fail("The reset made no practice accounts, so hashPassword isn't working yet. " + at("hash"));
  const good = await server.api("POST", "/api/signin", { username: member.username, password: member.password });
  if (good.status !== 200 || !good.cookie) return fail("Signing in with the right password answered " + good.status + ". Expected 200 and a session cookie. " + at("signin"));
  const wrong = await server.api("POST", "/api/signin", { username: member.username, password: "wrong-one-x" });
  const unknown = await server.api("POST", "/api/signin", { username: "nobody_check", password: "wrong-one-x" });
  if (wrong.status !== 401) return fail("A wrong password answered " + wrong.status + ". Expected 401. " + at("signin"));
  if (unknown.status !== 401) return fail("An unknown username answered " + unknown.status + ". Expected 401. " + at("signin"));
  if (!wrong.json || !unknown.json || wrong.json.error !== unknown.json.error) return fail("A wrong password and an unknown username should get the same message. " + at("signin"));
  const v = await view({ cookie: good.cookie });
  try {
    const shown = v.doc.querySelector('[data-check="me"]');
    if (!shown || !shown.textContent.includes(member.username)) return fail("Signed in, the header doesn't show the username. " + at("signin"));
  } finally {
    v.close();
  }
  return pass();
};

C.salted = async () => {
  const t = await makeTwins();
  if (t.stored.length !== 2) return fail("Two sign ups with one password didn't make two rows. " + at("hash"));
  if (t.stored[0].password_hash === t.stored[1].password_hash) return fail("Two accounts with the same password hold the same hash. Each needs its own random salt. " + at("hash"));
  if (t.stored.some((r) => r.password_hash.includes(t.password))) return fail("A stored value contains the password. " + at("hash"));
  return pass();
};

C.search = async () => {
  const { keywordSearch } = await load("server", "search.js");
  if (typeof keywordSearch !== "function") return fail("keywordSearch has no export in front of function in server/search.js. Put it back and save. " + at("words"));
  const qs = theme.keyword_questions || [];
  // One word first, then several, and last two words that stand apart in the post.
  const asked = [...qs.slice(0, 3), theme.apart_question].filter(Boolean).sort((a, b) => a.includes(" ") - b.includes(" "));
  for (const q of asked) {
    const step = at(q.includes(" ") ? "words" : "oneword");
    const r = await server.api("GET", "/api/search?q=" + encodeURIComponent(q));
    if (r.status !== 200 || !r.json || !Array.isArray(r.json.results)) return fail("Keyword search for \"" + q + "\" answered " + r.status + (r.json && r.json.error ? " (" + r.json.error + ")" : "") + ". " + step);
    const want = keywordExpected(q);
    const got = r.json.results.map((x) => x.id);
    if (got.join(",") !== want.join(","))
      return fail("Keyword search for \"" + q + "\" gave " + (got.join(", ") || "nothing") + ". By the rules it should give " + want.join(", ") + ". " + step);
    if (r.json.results.some((x) => x.why !== "words")) return fail("Each keyword result should have why: \"words\". " + step);
  }
  const none = await server.api("GET", "/api/search?q=" + encodeURIComponent(qs[3] || "zzqx"));
  if (none.status !== 200 || !none.json || !Array.isArray(none.json.results) || none.json.results.length !== 0)
    return fail("Keyword search for a word nothing has should answer 200 and an empty list. " + at("oneword"));
  // A word only the hidden post holds.
  const secret = await server.api("GET", "/api/search?q=" + encodeURIComponent(theme.hidden_word || "zzqx"));
  if (secret.status !== 200 || !secret.json || !Array.isArray(secret.json.results) || secret.json.results.length !== 0)
    return fail("Keyword search for \"" + theme.hidden_word + "\" gave a visitor a hidden " + nouns.post + ". Test status = 'shown' too, and keep round brackets around the rest. " + at("words"));
  return pass();
};

C.params = async () => {
  for (const q of ["it's", "x' OR '1'='1", "100%"]) {
    const r = await server.api("GET", "/api/search?q=" + encodeURIComponent(q));
    if (r.status >= 500) return fail("Searching for " + q + " broke the query (" + r.status + "). Every word goes in through a placeholder. " + at("words"));
    if (r.json && Array.isArray(r.json.results) && r.json.results.length > 0 && q.includes("OR"))
      return fail("A search with a quote in it changed your query. Every word goes in through a placeholder. " + at("words"));
  }
  return pass();
};

C.ac4 = async () => {
  const before = postCount();
  const anon = await server.api("POST", "/api/posts", goodPost("anon"));
  if (anon.status === 201 && anon.json) removePost(anon.json.id);
  if (anon.status !== 401) return fail("Writing a " + nouns.post + " with no sign in answered " + anon.status + ". Expected 401. " + at("ac4"));
  if (postCount() !== before) return fail("A refused write still added a row. " + at("ac4"));
  const r = await server.api("POST", "/api/posts", goodPost("member"), { as: "member" });
  if (r.status !== 201 || !r.json) return fail("A signed in " + nouns.member + " writing a good " + nouns.post + " got " + r.status + ". Expected 201. " + at("ac4"));
  removePost(r.json.id);
  return pass();
};

C.author = async () => {
  const member = server.account("member");
  const memberRow = member && rows("SELECT id FROM users WHERE username = ?", [member.username])[0];
  const r = await server.api("POST", "/api/posts", { ...goodPost("spoof"), author_id: 1 }, { as: "member" });
  if (r.status !== 201 || !r.json) return fail("A signed in write answered " + r.status + ". Expected 201. " + at("author"));
  const saved = rows("SELECT author_id FROM posts WHERE id = ?", [r.json.id])[0];
  removePost(r.json.id);
  if (!saved || !memberRow || saved.author_id !== memberRow.id)
    return fail("A " + nouns.post + " sent with author_id 1 was stored with author " + (saved ? saved.author_id : "none") + ". The server sets the author from the session. " + at("author"));
  return pass();
};

const someoneElse = async () => ((await server.cookie("me")) ? "me" : "member");
C.change = async () => {
  const as = await someoneElse();
  const before = rows("SELECT title FROM posts WHERE id = 1")[0];
  const change = await server.api("PUT", "/api/posts/1", { title: "Changed by check" }, { as });
  const after = rows("SELECT title FROM posts WHERE id = 1")[0];
  if (after && after.title !== before.title) write("UPDATE posts SET title = ? WHERE id = 1", [before.title]);
  if (change.status !== 403 || !after || after.title !== before.title)
    return fail("PUT /api/posts/1 as a " + nouns.member + " who didn't write it answered " + change.status + ". Expected 403 and nothing changed. " + at("change"));
  const own = as === "me" && rows("SELECT id, title FROM posts WHERE id = 101")[0];
  if (own) {
    const mineChange = await server.api("PUT", "/api/posts/101", { title: "My own " + nouns.post }, { as: "me" });
    write("UPDATE posts SET title = ? WHERE id = 101", [own.title]);
    if (mineChange.status !== 200) return fail("Changing your own " + nouns.post + " 101 answered " + mineChange.status + ". Expected 200. " + at("change"));
  }
  return pass();
};

C.remove = async () => {
  const del = await server.api("DELETE", "/api/posts/2", undefined, { as: await someoneElse() });
  const still = rows("SELECT id FROM posts WHERE id = 2").length === 1;
  if (del.status !== 403 || !still)
    return fail("DELETE /api/posts/2 as a " + nouns.member + " who didn't write it answered " + del.status + (still ? "" : " and the row is gone") + ". Expected 403 and the row still there. " + at("remove"));
  const none = await server.api("DELETE", "/api/posts/99999", undefined, { as: "member" });
  if (none.status !== 404) return fail("Removing a " + nouns.post + " that isn't there answered " + none.status + ". Expected 404: load the " + nouns.post + " first. " + at("remove"));
  return pass();
};

C.ac5 = async () => {
  const changed = await once("change");
  return changed.ok ? once("remove") : changed;
};

C.ap = async () => {
  const ai = readAiPart();
  if (!ai) return fail("SPEC.md has no section 6. " + at("spec"));
  if (ai.goesIn.length < 15 || ai.comesOut.length < 15) return fail("Section 6 needs Goes in and Comes out, 15 characters or more each. " + at("spec"));
  if (ai.example.length < 20) return fail("Section 6 needs one example with an input and the output you expect. " + at("spec"));
  if (ai.baseline.length < 40 || ai.baseline.length > 200) return fail("Section 6 needs the baseline in one sentence of 40 to 200 characters. " + at("spec"));
  return pass();
};

C.aprows = async () => {
  const ai = readAiPart();
  if (!ai) return fail("SPEC.md has no section 6. " + at("spec"));
  for (const id of ["ap1", "ap2"]) {
    const r = ai[id];
    if (!r || r.criterion.length < 30 || r.check.length < 20) return fail(id.toUpperCase() + " needs a criterion of 30 characters or more and a check of 20 or more. " + at("spec"));
  }
  if (!ai.ap3 || !/cutoff of:\s*0?\.\d+/.test(ai.ap3.criterion) || /<what>|<number>/.test(ai.ap3.criterion) || ai.ap3.check.length < 20)
    return fail("AP3 needs what it says when it isn't sure, a cutoff number, and a check. " + at("spec"));
  if (ai.rule.length < 40) return fail("Section 6 needs your scoring rule in one sentence of 40 characters or more. " + at("spec"));
  return pass();
};

// The sample is in place from the start. The example line and AP1 have to become the student's own.
C.own = async () => {
  const ai = readAiPart();
  if (!ai) return fail("SPEC.md has no section 6. " + at("spec"));
  const same = sameAsSample(ai, samples);
  if (same.example) return fail("The line that starts One example is still the sample. Put your own question there, and the " + nouns.post + " that answers it. " + at("spec"));
  const rest = ai.example.replace(/"[^"]*"/, "");
  if (!/(^|[^.\d])\d{1,4}(?![.\d])/.test(rest)) return fail("The line that starts One example needs the number of the " + nouns.post + " you expect, like " + nouns.post + " 101. " + at("spec"));
  if (!/(^|[^\d])0?\.\d+/.test(rest)) return fail("The line that starts One example needs its match number, like 0.55. npm run rank \"your question\" prints it. " + at("spec"));
  if (same.ap1) return fail("AP1 is still the sample. Say in your own words what your search has to get right. " + at("spec"));
  return pass();
};

C.ac6 = async () => {
  const s = await once("search");
  if (!s.ok) return s;
  const own = goodRecords()[0];
  if (own) {
    const word = own.title.split(/\s+/).find((w) => w.length >= 4 && /^[A-Za-z]+$/.test(w)) || own.title.split(/\s+/)[0];
    const r = await server.api("GET", "/api/search?q=" + encodeURIComponent(word));
    if (!r.json || !Array.isArray(r.json.results) || !r.json.results.some((x) => x.id === 101))
      return fail("Keyword search for \"" + word + "\", a word in your own " + nouns.post + " 101, didn't return it. " + at("words"));
  }
  return pass();
};

C.ac7 = async () => {
  const member = await server.api("POST", "/api/posts/3/hide", undefined, { as: "member" });
  const status3 = rows("SELECT status FROM posts WHERE id = 3")[0];
  if (member.status !== 403 || !status3 || status3.status !== "shown") {
    write("UPDATE posts SET status = 'shown' WHERE id = 3");
    return fail("A " + nouns.member + " hiding " + nouns.post + " 3 answered " + member.status + ". Expected 403 and the " + nouns.post + " still shown. " + at("ac7"));
  }
  const before = (await server.api("GET", "/api/posts")).json.length;
  const org = await server.api("POST", "/api/posts/3/hide", undefined, { as: "organizer" });
  try {
    if (org.status !== 200) return fail("The " + nouns.organizer + " hiding " + nouns.post + " 3 answered " + org.status + ". Expected 200. " + at("ac7"));
    const list = (await server.api("GET", "/api/posts")).json;
    if (list.some((p) => p.id === 3) || list.length !== before - 1) return fail("After hiding " + nouns.post + " 3 the list should show one fewer. " + at("ac7"));
    const title = rows("SELECT title FROM posts WHERE id = 3")[0].title;
    const found = await server.api("GET", "/api/search?q=" + encodeURIComponent(title));
    if (found.json && Array.isArray(found.json.results) && found.json.results.some((x) => x.id === 3)) return fail("A hidden " + nouns.post + " still comes back in keyword search for a visitor. " + at("words"));
    const v = await view({ url: "/posts/1", cookie: await server.cookie("organizer") });
    try {
      if (!v.find("button", "Hide")) return fail("Signed in as the " + nouns.organizer + ", the " + nouns.post + " page doesn't show Hide. " + at("ac7"));
    } finally {
      v.close();
    }
  } finally {
    write("UPDATE posts SET status = 'shown' WHERE id = 3");
  }
  return pass();
};

C.ac8 = async () => {
  const t = await suite();
  const total = t.pass + t.fail;
  if (t.fail > 0) {
    const first = t.tests.find((x) => !x.ok && !x.todo);
    return fail("npm test: " + t.pass + " pass, " + t.fail + " fail" + (first ? ". The first failing: " + first.name.slice(0, 80) : "") + ". " + at(first && !/mine\.test|change someone/.test(first.name) ? "ac7" : "ac8"));
  }
  if (total < 7) return fail("npm test ran " + total + " finished tests. AC8 needs at least seven. " + at("ac8"));
  if (!mineTestExpects()) return fail("test/mine.test.js has no finished test of yours that expects a 401 or a 403 (take its todo off). " + at("ac8"));
  return pass();
};

C.d1 = async () => {
  const before = JSON.stringify(rows("SELECT id, title, status FROM posts ORDER BY id"));
  const tries = [
    ["POST", "/api/posts", goodPost("d1")],
    ["PUT", "/api/posts/1", { title: "Changed with no session" }],
    ["POST", "/api/posts/1/hide", undefined],
  ];
  for (const [m, u, b] of tries) {
    const r = await server.api(m, u, b);
    if (r.status === 201 && r.json) removePost(r.json.id);
    if (r.status !== 401) return fail(m + " " + u + " with no session answered " + r.status + ". Expected 401: the rule has to be on the server. " + at("ac4"));
  }
  if (JSON.stringify(rows("SELECT id, title, status FROM posts ORDER BY id")) !== before) return fail("A request with no session changed a row. " + at("ac4"));
  return pass();
};

C.d2 = async () => {
  for (const id of ["ac5", "author", "salted"]) {
    const r = await once(id);
    if (!r.ok) return r;
  }
  return pass();
};

C.d3 = async () => {
  const a = await once("ac8");
  if (!a.ok) return a;
  const m1 = path.join(ROOT, "check", "m1", "server");
  if (!fs.existsSync(m1)) return fail("The packed m1 server is missing from check/.");
  const r = runTests(["test/mine.test.js"], { C2C_SERVER_DIR: m1, THEME_DIR: path.join(ROOT, "theme") });
  if (r.fail === 0) return fail("Your test in test/mine.test.js passes even against a server with no rules, so it can't fail. Assert the status. " + at("ac8"));
  return pass();
};

C.depth = async () => {
  for (const id of ["d1", "d2", "d3"]) {
    const r = await once(id);
    if (!r.ok) return fail(id + ": " + r.msg);
  }
  return pass();
};

async function meaning(q, opts = {}) {
  const extra = opts.fail ? "&fail=embed" : "";
  return server.api("GET", "/api/search?mode=" + (opts.mode || "meaning") + "&q=" + encodeURIComponent(q) + extra, undefined, opts.as ? { as: opts.as } : {});
}

C.answers = async () => {
  const r = await meaning(compare[1] || theme.sample_question);
  if (r.status !== 200 || !r.json) return fail("Search by meaning answered " + r.status + ". " + at("answers"));
  if (r.json.note && /is off/.test(r.json.note)) return fail("Search by meaning is still off. Run npm run kit and read the no line. " + at("guard"));
  const top = (r.json.results || [])[0];
  if (!top || typeof top.id !== "number" || typeof top.why !== "number") return fail("Search by meaning for \"" + compare[1] + "\" gave no result with an id and a similarity. " + at("answers"));
  return pass();
};

C.hidden = async () => {
  const hidden = rows("SELECT id, title FROM posts WHERE status = 'hidden'");
  for (const h of hidden) {
    for (const mode of ["keyword", "meaning"]) {
      const r = await meaning(h.title, { mode, as: "member" });
      if (r.json && Array.isArray(r.json.results) && r.json.results.some((x) => x.id === h.id))
        return fail("Hidden " + nouns.post + " " + h.id + " came back to a " + nouns.member + " in " + mode + " search. " + at("hidden"));
    }
  }
  return pass();
};

C.onsave = async () => {
  const body = { ...goodPost("onsave"), title: "Keyboard keys are sticky after a spilled drink", body: "Turn the keyboard over, let it dry for a day, then clean under each key with a damp cloth." };
  const r = await server.api("POST", "/api/posts", body, { as: "member" });
  if (r.status !== 201 || !r.json) return fail("A signed in write answered " + r.status + ". " + at("onsave"));
  try {
    const stored = rows("SELECT post_id FROM post_vectors WHERE post_id = ?", [r.json.id]);
    if (!stored.length) return fail("A " + nouns.post + " saved through the API has no vector until npm run index. Index it when it's saved. " + at("onsave"));
    const found = await meaning("my drink went on the keyboard and now the buttons stick");
    if (!found.json || !Array.isArray(found.json.results) || !found.json.results.some((x) => x.id === r.json.id))
      return fail("A " + nouns.post + " saved through the API isn't found by meaning. " + at("onsave"));
  } finally {
    removePost(r.json.id);
  }
  return pass();
};

// A catch that answers but doesn't return goes on to the lines after it. The answer still arrives, and
// then the API hits a second error that only its terminal shows. This reads what it printed since.
async function secondError(since) {
  await new Promise((resolve) => setTimeout(resolve, 300));
  // The fail switch's own error, printed by a catch that logs it, doesn't count.
  const line = server.log.slice(since).split(/\r?\n/).find((l) => /Error|Cannot read|is not a function|is not defined|headers after they are sent/i.test(l) && !/isn't available|fail=embed/.test(l));
  return line ? line.trim().slice(0, 120) : "";
}

C.fallback = async () => {
  const since = server.log.length;
  const r = await meaning(compare[0] || "help", { fail: true });
  if (r.status !== 200 || !r.json) return fail("With the fail switch on, search by meaning answered " + r.status + ". Expected 200 with keyword results. " + at("fallback"));
  if (r.json.mode !== "keyword" || !/isn't available/.test(r.json.note || "")) return fail("With the fail switch on, the answer should have mode keyword and the note about search by meaning. " + at("fallback"));
  const second = await secondError(since);
  if (second) return fail("With the fail switch on, your API answered with keyword results and then hit a second error: " + second + ". Put return in front of the answer in your catch, so nothing after it runs. " + at("fallback"));
  return pass();
};

C.both5 = async () => {
  let both = 0;
  const missed = [];
  for (const [i, q] of compare.slice(0, 5).entries()) {
    const k = await server.api("GET", "/api/search?mode=keyword&q=" + encodeURIComponent(q));
    const m = await meaning(q);
    const ok = (r) => r.status === 200 && r.json && Array.isArray(r.json.results) && !(r.json.note && /is off|isn't available/.test(r.json.note));
    if (ok(k) && ok(m) && m.json.mode !== "keyword") both++;
    else missed.push(i + 1);
  }
  const value = both + "/" + Math.min(5, compare.length);
  if (missed.length) return fail("Both versions didn't answer compare input " + missed.join(", ") + ". Run npm run compare. " + at("both5"), value);
  return pass(value);
};

const isNone = (e) => String(e).toUpperCase() === "NONE";
C.cases = async () => {
  const none = allCases.filter((c) => isNone(c.expect)).length;
  if (myFive.length < 5) return fail("Your five hold " + myFive.length + (myFive.length === 1 ? " case" : " cases") + ". Add one with npm run case mine \"your question\" 4. " + at(myFive.length === 4 ? "fifth" : "cases"));
  if (theTen.length < 10) return fail("The ten hold " + theTen.length + " cases. Get the shipped ones back with npm run option " + (theme.option || "a") + ". " + at("cases"));
  if (none < 3) return fail("Only " + none + " cases expect none. You need 3. " + at("cases"));
  const shownIds = new Set(rows("SELECT id FROM posts WHERE status = 'shown'").map((r) => r.id));
  const bad = allCases.find((c) => !isNone(c.expect) && !shownIds.has(Number(c.expect)));
  if (bad) return fail("The case \"" + bad.q + "\" expects " + nouns.post + " " + bad.expect + ", which isn't a shown " + nouns.post + " after a reset. " + at("cases"));
  return pass();
};

// The rows of EVAL.md are found by their words, so an extra row never moves another one.
const evalRows = () => readEval().rows;
const isAi = (r) => /^AI part/.test(r.version);
const isFinal = (r) => /^final\b/i.test(r.changed);
const isFix = (r) => /^fix:/i.test(r.changed);
const isMarked = (r) => /\b(kept|undone)\b/i.test(r.changed);
const firstBaseline = () => evalRows().find((r) => /^Baseline/.test(r.version) && r.ten);
const finalRows = () => evalRows().filter((r) => isFinal(r) && r.ten && r.five);

C.run1 = async () => {
  if (!firstBaseline()) return fail("EVAL.md has no Baseline row. Run npm run score baseline \"first run\". " + at("run1"));
  return pass();
};

C.run2 = async () => {
  const row = evalRows().find((r) => isAi(r) && r.ten);
  if (!row) return fail("EVAL.md has no row for the AI part. Run npm run score ai \"first run\". " + at("run2"));
  const most = Math.max(...evalRows().map((r) => (r.ten ? r.ten.total : 0)));
  if (theTen.length < most) return fail("The ten hold " + theTen.length + " cases now, and a row of EVAL.md scored " + most + ". A case was taken out. " + at("run2"));
  return pass();
};

C.pinned = async () => {
  const r = runTests(["test/search.test.js"]);
  const own = r.tests.filter((t) => !t.todo && t.name !== "the closest post comes first");
  if (!own.length) return fail("test/search.test.js needs your say no test. Finish it, then delete its todo. " + at("pinned"));
  const red = own.find((t) => !t.ok);
  if (red) return fail("Your test \"" + red.name.slice(0, 70) + "\" is red. Run npm test and read why. " + at("pinned"));
  const text = readText("test/search.test.js") || "";
  const blocks = text.split(/\ntest\(/).slice(1).filter((b) => !/\{\s*todo\s*:/.test(b.split("\n")[0]));
  if (!blocks.some((b) => /fakeEmbed/.test(b) && /(length,\s*0|\.length === 0|deepEqual\([^)]*\[\]\s*\))/.test(b)))
    return fail("Your say no test should use the fake embedder and assert the results list is empty. " + at("pinned"));
  return pass();
};

C.tried = async () => {
  if (!evalRows().some((r) => isAi(r) && isMarked(r))) return fail("EVAL.md has no change that says kept or undone. Run npm run score ai \"what I changed\", then npm run score kept or npm run score undone. " + at("tried"));
  return pass();
};

// The cases as they were in the save that first held a Baseline row.
function casesAtBaseline() {
  const log = (git(["log", "--format=%H", "--reverse", "--", "EVAL.md"]) || "").split("\n").filter(Boolean);
  for (const sha of log) {
    if (!/^\|\s*\d+\s*\|[^|]*\|\s*Baseline/m.test(git(["show", sha + ":EVAL.md"]) || "")) continue;
    try {
      return JSON.parse(git(["show", sha + ":theme/mine.json"]) || "{}");
    } catch {
      return null;
    }
  }
  return null;
}

C.grew = async () => {
  const base = firstBaseline();
  if (!base) return fail("EVAL.md has no Baseline row. " + at("run1"));
  if (theTen.length <= base.ten.total) return fail("The ten hold " + theTen.length + " cases, no more than when you scored the baseline. Add today's two with npm run case ten. " + at("grew"));
  const old = casesAtBaseline();
  for (const name of ["my_five", "added_to_ten"]) {
    const now = listOf(mine, name);
    const changed = listOf(old, name).find((c, i) => !now[i] || now[i].q !== c.q || String(now[i].expect) !== String(c.expect));
    if (changed) notes.push("note     The case \"" + changed.q + "\" was changed after the first score. That's fine for a typing mistake. It never changes because a version failed it.");
  }
  return pass();
};

C.fix = async () => {
  const fixes = evalRows().filter(isFix);
  if (!fixes.length) return fail("EVAL.md has no row that starts with fix: yet. Run npm run score ai \"fix: the question, what you changed\". " + at("fix"));
  if (!fixes.some(isMarked)) return fail("Your fix: row doesn't say kept or undone. Is it the last row? Run npm run score kept or npm run score undone. If it isn't, add the word at the end of its What changed cell in EVAL.md. " + at("fix"));
  return pass();
};

C.final = async () => {
  const done = finalRows();
  if (!done.some((r) => /^Baseline/.test(r.version)) || !done.some(isAi)) return fail("EVAL.md needs two rows that say final. Run npm run score final, once. " + at(session >= 15 ? "late" : "final"));
  return pass();
};

// The sweep table worked out by the check itself, with none of the student's functions in it.
async function sweepExpected() {
  const r = spawnSync(process.execPath, ["check/embed.mjs"], { cwd: ROOT, encoding: "utf8", input: JSON.stringify(theTen.map((c) => c.q)), maxBuffer: 1 << 26 });
  if (r.status !== 0) throw new Error("the model didn't load: " + (r.stderr || "").trim().split("\n")[0]);
  const questions = JSON.parse(r.stdout);
  const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0);
  const posts = rows("SELECT posts.id, post_vectors.vector FROM posts JOIN post_vectors ON post_vectors.post_id = posts.id WHERE posts.status = 'shown' ORDER BY posts.id")
    .map((r) => ({ id: r.id, v: JSON.parse(r.vector) }));
  const best = [];
  for (const [i, c] of theTen.entries()) {
    const q = questions[i];
    const sims = posts.map((p) => ({ id: p.id, sim: dot(q, p.v) / Math.sqrt(dot(q, q) * dot(p.v, p.v)) }));
    best.push({ expect: c.expect, top: sims.sort((a, b) => b.sim - a.sim)[0] });
  }
  return [0.25, 0.3, 0.35, 0.4, 0.45].map((floor) => {
    let passed = 0;
    let noMatch = 0;
    let wrongPost = 0;
    for (const { expect, top } of best) {
      const got = top && top.sim >= floor ? String(top.id) : null;
      if (isNone(expect) ? got === null : got === String(expect)) passed++;
      else if (got === null) noMatch++;
      else wrongPost++;
    }
    return [floor, passed, noMatch, wrongPost];
  });
}

const EXT = {
  a: {
    async e1() {
      const q = compare[0];
      const m = await meaning(q);
      const b = await meaning(q, { mode: "blend" });
      if (b.status !== 200 || !b.json || b.json.mode !== "blend") return fail("mode=blend answered " + b.status + (b.json && b.json.mode ? " with mode " + b.json.mode : "") + ". Expected 200 and mode blend. " + at("e1"));
      const top = (m.json && m.json.results && m.json.results[0]) || null;
      const kw = keywordExpected(q);
      const same = top && b.json.results.find((x) => x.id === top.id);
      if (!top || !same || (kw.includes(top.id) && Math.abs(same.why - top.why - 0.15) > 0.011))
        return fail("For \"" + q + "\" the blend score of a " + nouns.post + " keyword search also finds should be its similarity plus 0.15. " + at("e1"));
      const none = await meaning(compare[4] || "zzqx zzqx", { mode: "blend" });
      if (!none.json || !Array.isArray(none.json.results) || none.json.results.length) return fail("Blend should keep the floor: compare input 5 should still get nothing. " + at("e1"));
      return pass();
    },
    async e2() {
      const v = await view({ url: "/search?q=" + encodeURIComponent(compare[0]) + "&mode=blend" });
      try {
        await v.waitText("matched", 3000);
        const text = v.text();
        if (!v.find("button", "Best of both")) return fail("The search page has no Best of both button.");
        if (!/matched (by meaning and your words|your words|by meaning)/.test(text)) return fail("Each result should say why it matched: words, meaning or both.");
      } finally {
        v.close();
      }
      return pass();
    },
  },
  c: {
    async e1() {
      const r = spawnSync(process.execPath, ["scripts/sweep.mjs"], { cwd: ROOT, encoding: "utf8", env: server.env() });
      const printed = [...(r.stdout || "").matchAll(/^\s*(0\.\d\d)\s+(\d+)\s+(\d+)\s+(\d+)\s*$/gm)].map((m) => m.slice(1).map(Number));
      if (printed.length < 5) {
        const why = (r.stdout || "").trim().split("\n")[0] || (r.stderr || "").split("\n").find((l) => /Error/.test(l)) || "";
        return fail("npm run sweep printed " + printed.length + " rows. It should print five, one a floor. " + (why ? "It says: " + why.slice(0, 140) + " " : "") + at("e1"));
      }
      const want = await sweepExpected();
      for (const [i, row] of want.entries()) {
        if (printed[i].join() !== row.join())
          return fail("npm run sweep at " + row[0].toFixed(2) + " says passes " + printed[i][1] + ", good questions with no match " + printed[i][2] + ", wrong posts " + printed[i][3] + ". The check counts " + row.slice(1).join(", ") + ". Did you use floor, not FLOOR? " + at("e1"));
      }
      return pass();
    },
    async e2() {
      return fail("The organizer only table page isn't built yet.");
    },
  },
};

C.e1 = async () => EXT[extension().key].e1();
C.e2 = async () => EXT[extension().key].e2();

// No extension named in section 7 counts as extension a.
function extension() {
  const ext = readExtension();
  return ext.key ? { key: ext.key, named: true } : { key: "a", named: false };
}

C.scored = async () => {
  const mineIs = extension().key === "a" ? (r) => /blend/i.test(r.version) : (r) => !/blend/i.test(r.version);
  if (!evalRows().some((r) => isAi(r) && r.ten && !isFinal(r) && !isFix(r) && /extension/i.test(r.changed) && mineIs(r)))
    return fail("EVAL.md has no row for your extension. Run " + (extension().key === "a" ? 'npm run score blend "extension a"' : 'npm run score ai "extension c: what the sweep supports"') + ". " + at("scored"));
  return pass();
};

// The three unhappy paths, each caused the way the lesson says, each read from what the page shows.
C.trouble = async () => {
  let good = 0;
  const notes = [];
  // Empty: the question nothing answers.
  {
    const v = await view({ url: "/search?q=" + encodeURIComponent(compare[4] || "zzqx") + "&mode=meaning" });
    try {
      await v.waitText("No good match", 3000);
      if (v.text().includes("No good match for that.") && v.find("button", "Try these words as a keyword search")) good++;
      else notes.push("empty: the question nothing answers should show \"No good match for that.\" and the keyword button (session 10)");
    } finally {
      v.close();
    }
  }
  // Wrong input: a short password, then a taken username.
  {
    const users = rows("SELECT COUNT(*) AS n FROM users")[0].n;
    const short = await server.api("POST", "/api/signup", { username: "check_short", password: "abcde" });
    const taken = await server.api("POST", "/api/signup", { username: "practice_member", password: "practice-pass-x" });
    const same = rows("SELECT COUNT(*) AS n FROM users")[0].n === users;
    let shown = false;
    const v = await view({ url: "/signup" });
    try {
      const inputs = v.doc.querySelectorAll("input");
      if (inputs.length >= 2) {
        await v.fill(inputs[0], "check_page_user");
        await v.fill(inputs[1], "abcde");
        await v.submit(v.doc.querySelector("form"));
        const said = () => v.doc.querySelector(".field-error");
        await waitFor(() => said(), 2000);
        shown = Boolean(said()) && said().textContent.includes("8 or more");
      }
    } finally {
      v.close();
    }
    if (short.status === 400 && taken.status === 400 && same && shown && short.json && /\w{4,}/.test(short.json.error || "")) good++;
    else notes.push("wrong input: a 5 character password and a taken username should each get 400 with a sentence, save nothing, and show the sentence beside the field (session 4)");
  }
  // Failed read: the fail switch.
  {
    const since = server.log.length;
    const api = await meaning(compare[0] || "help", { fail: true });
    const second = await secondError(since);
    const v = await view({ url: "/search?q=" + encodeURIComponent(compare[0] || "help") + "&mode=meaning&fail=embed" });
    let shown = false;
    try {
      await v.waitText("isn't available", 3000);
      shown = v.text().includes("Search by meaning isn't available right now. Showing keyword results.");
    } finally {
      v.close();
    }
    if (api.status === 200 && api.json && api.json.mode === "keyword" && shown && !second) good++;
    else if (second) notes.push("failed read: with ?fail=embed your API answered and then hit a second error, " + second + ". The catch needs return in front of its answer (session 11)");
    else notes.push("failed read: with ?fail=embed the page should show keyword results under the line about search by meaning (session 11)");
  }
  return good === 3 ? pass("3/3") : fail(notes[0] + ".", good + "/3");
};

C.limits = async () => {
  const l = readLimits();
  if (!l) return fail("The README has no Limits heading. " + at("limits"));
  for (const [k, label] of [["cant", "What it can't do"], ["keyword", "Where keyword search does as well or better"], ["real", "What a real build would need"]]) {
    if (l[k].length < 60) return fail("Limits, \"" + label + "\" is " + l[k].length + " characters. Each part needs 60 or more. " + at("limits"));
  }
  return pass();
};

C.marked = async () => {
  if (!git(["rev-parse", "-q", "--verify", "refs/tags/v2"])) return fail("There's no v2 tag yet. Run npm run save v2. " + at("freeze"));
  return pass();
};

// The freeze check: a clean start from the reset and the index, every provided criterion, the
// compare run, the tests, the three unhappy paths and the kit, then all of it a second time.
const FREEZE = ["ac1", "ac2", "ac3", "ac4", "ac5", "ac6", "ac7", "ac8", "both5", "trouble", "kitall"];
C.kitall = () => kitCondition(["dot", "similarity", "retrieve", "guard", "passes"]);
C.clean = async () => {
  let good = 0;
  let firstNote;
  for (let round = 0; round < 2; round++) {
    await server.stop();
    cache.clear();
    twins = null;
    testRun = null;
    const boot = await bootServer();
    let ok = boot.ok;
    if (!ok) firstNote = firstNote || boot.msg;
    for (const id of ok ? FREEZE : []) {
      const r = await once(id, true);
      if (!r.ok) {
        ok = false;
        firstNote = firstNote || "clean run " + (round + 1) + ": " + id + ": " + r.msg;
        break;
      }
    }
    if (ok) good++;
  }
  cache.clear();
  twins = null;
  await server.stop();
  await bootServer();
  return { ok: good === 2, msg: firstNote, value: good + "/2" };
};

C.block = async () => {
  const s = readShowcase();
  if (!s.filled) return fail("Your README's Showcase block is missing " + s.blanks[0] + ". Press Copy for README and paste it over the empty block. " + at("block"));
  return pass();
};

C.shot = async () => {
  const file = path.join(ROOT, "showcase", "screenshot.png");
  if (!fs.existsSync(file)) return fail("There's no showcase/screenshot.png yet. " + at("shot"));
  if (fs.readFileSync(file).subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") return fail("showcase/screenshot.png isn't a PNG picture. " + at("shot"));
  return pass();
};

C.numbers = async () => {
  const s = readShowcase();
  if (!s.scores.length) return fail("The Showcase block has no scores line. Copy both final rows of EVAL.md into your card. " + at("numbers"));
  if (s.doubled) return fail('Your Showcase block says "' + s.doubled + '". Write each score once, like "' + s.doubled.replace(/ of \d+$/, "") + '". ' + at("numbers"));
  if (s.unread) return fail("Part of the scores line in your Showcase block doesn't read like \"baseline 6 of 12, AI part 11 of 12\". Copy both final rows of EVAL.md into your card again. " + at("numbers"));
  const done = finalRows();
  const base = done.find((r) => /^Baseline/.test(r.version));
  const best = done.find(isAi);
  if (!base || !best) return fail("EVAL.md needs its two final rows before a score can go on the card. " + at("late"));
  // The card may print the ten, the five, or the two added up.
  const cells = (row, five) => {
    const sum = row.ten.passed + row.five.passed + " of " + (row.ten.total + row.five.total);
    return five === true ? [row.five.score] : five === false ? [row.ten.score] : [row.ten.score, row.five.score, sum];
  };
  for (const line of s.scores) {
    const which = /five|own/i.test(line.label) ? true : /practice|the ten/i.test(line.label) ? false : null;
    for (const [name, score, row] of [["baseline", line.baseline, base], ["AI part", line.now, best]]) {
      const fits = cells(row, which);
      if (!fits.includes(score)) return fail("\"" + line.label + "\" says " + name + " " + score + ". The final row of EVAL.md says " + fits.join(" or ") + ". " + at("numbers"));
    }
  }
  return pass();
};

C.frozen = async () => {
  if (!git(["rev-parse", "-q", "--verify", "refs/tags/v2"])) return fail("There's no v2 tag. Run npm run save v2, then this check again. " + at("freeze"));
  const changed = (git(["diff", "--name-status", "--no-renames", "v2", "HEAD"]) || "").split("\n").filter(Boolean).map((l) => l.split("\t"));
  const other = changed.filter(([, f]) => f !== "README.md" && !f.startsWith("showcase/"));
  if (other.length) {
    const [how, f] = other[0];
    const name = /\s/.test(f) ? '"' + f + '"' : f;
    const line = how === "A" ? "git rm " + name : "git checkout v2 -- " + name;
    return fail("Since v2 you changed " + f + ". After the freeze only README.md and showcase/ change. This line puts it back: " + line + "   Then save and check again. " + at("frozen"));
  }
  return pass();
};

// ---------------------------------------------------------------- running
async function once(id, fresh) {
  if (!fresh && cache.has(id)) return cache.get(id);
  let result;
  try {
    result = await C[id]();
  } catch (error) {
    result = fail(fileMistake(error) || "The check hit an error while testing " + id + ": " + String(error.message).split("\n")[0].slice(0, 140));
  }
  if (!fresh) cache.set(id, result);
  return result;
}

function earlierIds(s) {
  const ids = [];
  for (const k of SESSION_LIST) {
    if (k >= s) break;
    for (const id of SESSIONS[k].today) if (!["spaces", "clean", "marked"].includes(id) && !ids.includes(id)) ids.push(id);
  }
  return ids;
}

const FILE_ONLY = /^(option|mine|ap|aprows|own|kitb\d|weights|run\d|tried|fix|grew|scored|final|limits|marked|block|shot|numbers|frozen|cases|pinned|ac8|d3)$/;

async function main() {
  const plan = SESSIONS[session];
  const sentences = [];
  if (session >= 8) startSuite();
  const boot = await bootServer();
  await pages.open();
  const results = [];
  const test = async (id) => (boot.ok || FILE_ONLY.test(id) ? once(id) : boot);
  // The limits come last, so a student can still be writing them when the freeze check starts.
  for (const id of plan.today) if (id !== "limits") results.push([id, await test(id)]);
  if (session > 1) {
    let earlier = pass();
    for (const id of earlierIds(session)) {
      const r = await test(id);
      if (!r.ok) {
        // The same mistake as one of today's (a file that can't run, a server that didn't start) prints once.
        const same = results.some(([, t]) => !t.ok && t.msg === r.msg);
        earlier = fail(same ? r.msg : "Session " + OWNER[id] + "'s " + label(id) + " no longer passes. " + r.msg);
        break;
      }
    }
    results.push(["earlier", earlier]);
  }
  if (plan.today.includes("limits")) results.push(["limits", await test("limits")]);
  const ext = extension();
  if (session >= 12 && !ext.named) notes.push("note     Section 7 of SPEC.md names no extension, so this reads it as a, Best of both. " + at("extension"));

  const passed = results.filter(([, r]) => r.ok).length;
  // One mistake can stop several conditions. Its sentence prints once.
  const said = new Set();
  for (const [id, r] of results) {
    if (r.ok || said.has(r.msg)) continue;
    said.add(r.msg);
    sentences.push(label(id).padEnd(8) + " " + r.msg);
  }

  const flags = [];
  const has = (id) => results.find(([k]) => k === id);
  if (session <= 2) flags.push("setup=" + setupFlag(boot.ok && (await once("run")).ok));
  const safe = safeScan();
  if (!safe.ok) sentences.push("safe     " + safe.msg);
  flags.push("safe=" + (safe.ok ? "ok" : "no"));
  const stack = stackCheck();
  if (!stack.ok) sentences.push("stack    " + stack.msg);
  flags.push("stack=" + (stack.ok ? "ok" : "no"));
  if (session in KIT_FOR) {
    const k = KIT_FOR[session] ? await once(KIT_FOR[session]) : pass();
    flags.push("kit=" + (k.ok ? "ok" : "no"));
  }
  if (session === 8 || session === 15) {
    const d = has("depth") ? has("depth")[1] : await once("depth");
    if (session === 8 && !d.ok) sentences.push("depth    " + d.msg);
    flags.push("depth=" + (d.ok ? "ok" : "no"));
  }
  if (session >= 7) flags.push("spec=" + specFlag(readAiPart(), samples));
  if (session === 10 || session === 11) {
    const b = has("both5") ? has("both5")[1] : await once("both5");
    flags.push("both=" + (b.value || "0/5"));
  }
  if (session >= 12) flags.push("ext=" + ext.key);
  if (session >= 14) {
    const e2 = await once("e2");
    if (!e2.ok) sentences.push("e2       " + e2.msg + " (E2 can ship with a note in section 8 of SPEC.md.)");
    flags.push("e2=" + (e2.ok ? "ok" : "no"));
  }
  if (session >= 12) {
    flags.push("cases=" + allCases.length);
    flags.push("scores=" + evalRows().filter((r) => r.ten).length);
  }
  if (session === 15) {
    // A server that didn't start, or a page that can't run, passes none of them.
    flags.push("clean=" + (has("clean")[1].value || "0/2"));
    flags.push("trouble=" + (has("trouble")[1].value || "0/3"));
  }
  if (session === 16) flags.push("card=" + ((await once("block")).ok && (await once("shot")).ok ? "ok" : "no"));
  if (session >= 14) flags.push("ahead=" + (await aheadCount(ext.key)));
  flags.push("saves=" + (git(["rev-list", "--count", "HEAD"]) || "na"));
  const marker = (readText(".checkpoint") || "").trim();
  flags.push("start=" + (/^cp\d{2}$/.test(marker) ? marker : "own"));

  const total = results.length;
  const status = passed === total ? "PASS" : "PART";
  const body = ["C2C_CHECK", COURSE, "S" + String(session).padStart(2, "0"), "M" + plan.m, status, passed + "/" + total, ...flags].join(" ");
  const line = body + " " + (await lineCode(body, productName));
  for (const s of [...sentences, ...new Set(notes)]) console.log(s);
  console.log(line);
}

async function aheadCount(chosen) {
  let n = 0;
  for (const key of Object.keys(EXT)) {
    if (key === chosen) continue;
    try {
      if ((await EXT[key].e1()).ok) {
        n++;
        break;
      }
    } catch {
      // not built
    }
  }
  const workflows = path.join(ROOT, ".github", "workflows");
  const hasWorkflow = fs.existsSync(workflows) && fs.readdirSync(workflows).some((f) => /npm test/.test(fs.readFileSync(path.join(workflows, f), "utf8")));
  if (hasWorkflow && Number(git(["rev-list", "--merges", "--count", "HEAD"]) || 0) > 0) n++;
  // A page file with a mistake stops the conditions above with its own sentence. Here it counts nothing.
  let v;
  try {
    v = await view({ url: "/search" });
  } catch {
    return n;
  }
  try {
    const inputs = [...v.doc.querySelectorAll("input")];
    const labelled = inputs.every((i) => i.closest("label") || i.getAttribute("aria-label") || (i.id && v.doc.querySelector('label[for="' + i.id + '"]')));
    if (labelled && v.doc.querySelector("[aria-live]")) n++;
  } finally {
    v.close();
  }
  return n;
}

const started = Date.now();
try {
  await main();
} finally {
  await server.stop();
  server.cleanup();
  await pages.close();
  const { closeModel } = await load("server", "ai", "embed.js");
  await closeModel();
  if (process.env.C2C_CHECK_TIME) console.log("(check took " + ((Date.now() - started) / 1000).toFixed(1) + " s)");
}
process.exit(0);
