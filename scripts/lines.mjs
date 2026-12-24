// npm run lines              prints every shown post as [15] Title
// npm run lines 101 1 2      prints those posts with their bodies, one line each, ready to paste
import { db } from "../server/db.js";

const ids = process.argv.slice(2).map(Number);
if (ids.some((id) => !Number.isInteger(id))) {
  console.log("Use numbers only: npm run lines 101 1 2");
  process.exit(1);
}
let rows;
try {
  rows = db.prepare("SELECT id, title, body, status FROM posts ORDER BY id").all();
} catch {
  console.log("The database has no posts yet. Type npm run db:reset.");
  process.exit(1);
}
if (!ids.length) {
  for (const row of rows) if (row.status === "shown") console.log("[" + row.id + "] " + row.title);
}
for (const id of ids) {
  const row = rows.find((r) => r.id === id);
  if (!row) console.log("There's no post " + id + ". Type npm run lines to see the numbers.");
  else console.log("[" + row.id + "] " + row.title + (row.status === "shown" ? "" : " (hidden)") + ". " + row.body.replace(/\s+/g, " "));
}
