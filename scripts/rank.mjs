// npm run rank "my paper won't come out": ranks every shown post against your question with your own
// similarity, and prints the top three (or more: npm run rank "question" 5).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const theme = JSON.parse(fs.readFileSync(path.join(root, "theme", "theme.json"), "utf8"));
const question = process.argv[2] || theme.sample_question;
const top = Number(process.argv[3] || 3);
const { db } = await import("../server/db.js");
const { embed } = await import("../server/ai/embed.js");
const { similarity } = await import("../server/ai/kit.js");
let rows;
try {
  rows = db.prepare("SELECT posts.id, posts.title, posts.status, post_vectors.vector FROM posts LEFT JOIN post_vectors ON post_vectors.post_id = posts.id").all();
} catch {
  console.log("The database has no tables yet. Run npm run db:reset, then npm run index.");
  process.exit(1);
}
const q = await embed(question);
const scored = [];
let missing = 0;
for (const row of rows) {
  if (row.status !== "shown") continue;
  if (!row.vector) {
    missing++;
    console.log("post " + row.id + ": no vector yet. Run npm run index.");
    continue;
  }
  try {
    scored.push({ id: row.id, title: row.title, sim: similarity(q, JSON.parse(row.vector)) });
  } catch (error) {
    console.log("Your similarity stopped: " + error.message);
    process.exit(1);
  }
}
scored.sort((a, b) => b.sim - a.sim);
console.log('Top ' + top + ' for "' + question + '":');
for (const s of scored.slice(0, top)) console.log("  " + String(s.id).padStart(3) + "  " + s.sim.toFixed(3) + "  " + s.title);
if (missing) console.log(missing + " posts had no vector.");
const { closeModel } = await import("../server/ai/embed.js");
await closeModel();
