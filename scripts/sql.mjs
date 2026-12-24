// npm run sql "SELECT * FROM posts": runs one statement on your database and prints the rows,
// or the number of rows it changed.
import Database from "better-sqlite3";
import fs from "node:fs";
import { DB_PATH as dbPath } from "../server/paths.js";

const statement = process.argv.slice(2).join(" ").trim();
if (statement === "") {
  console.log('Add a statement: npm run sql "SELECT * FROM posts"');
  process.exit(1);
}
if (!fs.existsSync(dbPath)) {
  console.log("No database yet. Run npm run db:reset first.");
  process.exit(1);
}
const db = new Database(dbPath);
try {
  const query = db.prepare(statement);
  if (query.reader) {
    const rows = query.all();
    if (rows.length === 0) console.log("(no rows)");
    else console.table(rows);
  } else {
    const info = query.run();
    console.log(info.changes + " row(s) changed.");
  }
} catch (error) {
  console.log("SQL error: " + error.message);
  process.exitCode = 1;
}
