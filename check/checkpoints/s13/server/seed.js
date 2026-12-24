// The reset: fills the database again from schema.sql, your theme and your mine.json.
// It works inside the file that's there, in one go, so an app that's running shows the new data at once.
// It also makes three practice accounts with fresh random passwords, prints them, and keeps them
// in .practice-accounts, a file Git never saves. npm run db:reset runs this, then the index.
import fs from "node:fs";
import crypto from "node:crypto";
import path from "node:path";
import Database from "better-sqlite3";
import { DB_PATH, PRACTICE_FILE, SERVER, THEME } from "./paths.js";
import { readMine, readPack, categories } from "./theme.js";
import { hashPassword } from "./lib/passwords.js";

const pack = readPack();
const mine = readMine() || {};
if (fs.existsSync(path.join(THEME, "mine.json")) && !readMine()) {
  console.log("theme/mine.json isn't valid JSON, so your own posts are missing. Get your last saved one back: git checkout HEAD -- theme/mine.json");
}
const LOCKED = "locked";
const START = Date.UTC(2026, 0, 5);

// Practice accounts: a member, an organizer, and your own username from mine.json.
// Their passwords are hashed before the database is touched, because a hash is slow on purpose.
const own = typeof mine.username === "string" && /^[A-Za-z0-9_]{3,20}$/.test(mine.username.trim()) ? mine.username.trim() : null;
const practice = [["practice_member", "member"], ["practice_organizer", "organizer"]];
if (own && !pack.members.includes(own)) practice.push([own, "member"]);
const lines = [];
let hashing = true;
const accounts = practice.map(([name, role]) => {
  const password = crypto.randomBytes(9).toString("base64url");
  let hash = LOCKED;
  try {
    hash = hashPassword(password);
  } catch (error) {
    if (!/isn't written yet/.test(error.message)) throw error;
    hashing = false;
  }
  if (hash !== LOCKED) lines.push(name + " " + password + " " + role);
  return { name, role, hash };
});

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = OFF"); // the tables go and come back below, in any order

const records = Array.isArray(mine.records) ? mine.records : [];
let added = 0;
db.transaction(() => {
  for (const { name } of db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all()) {
    db.exec('DROP TABLE "' + name + '"');
  }
  db.exec(fs.readFileSync(path.join(SERVER, "schema.sql"), "utf8"));

  const addUser = db.prepare("INSERT INTO users (username, password_hash, role, created_at) VALUES (?, ?, ?, ?)");
  const ids = {};
  for (const name of pack.members) ids[name] = addUser.run(name, LOCKED, "member", START).lastInsertRowid;
  for (const a of accounts) ids[a.name] = addUser.run(a.name, a.hash, a.role, START).lastInsertRowid;

  const addPost = db.prepare(
    "INSERT INTO posts (id, title, body, category, tag, helped, status, author_id, author_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
  );
  for (const p of pack.posts) {
    addPost.run(p.id, p.title, p.body, p.category, p.tag ?? null, p.helped ?? 0, p.status || "shown", ids[p.author] ?? null, p.author, START + p.id * 3600000);
  }
  // Your own posts get ids from 101 and belong to your username.
  const allowed = categories();
  records.forEach((r, i) => {
    if (!r || typeof r.title !== "string" || typeof r.body !== "string" || !allowed.includes(r.category)) return;
    addPost.run(101 + i, r.title.trim(), r.body.trim(), r.category, r.tag ?? null, 0, "shown", own ? ids[own] : null, own || "me", START + (200 + i) * 3600000);
    added++;
  });
}).immediate();
db.close();

if (lines.length) fs.writeFileSync(PRACTICE_FILE, lines.join("\n") + "\n");
else fs.rmSync(PRACTICE_FILE, { force: true });
const shown = pack.posts.filter((p) => (p.status || "shown") === "shown").length;
console.log("Database rebuilt: " + pack.posts.length + " posts from your option (" + shown + " shown), " + added + " of your own.");
if (lines.length) {
  console.log("Practice sign ins (also in .practice-accounts, which Git never saves):");
  for (const line of lines) console.log("  username: " + line.split(" ").slice(0, 2).join("  password: "));
} else if (!hashing) {
  console.log("Practice accounts arrive once hashPassword is written (session 4).");
}
