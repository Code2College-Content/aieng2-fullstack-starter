// npm run sweep: extension c, the floor sweep. For five floors it scores the ten and counts what happened.
// It ships almost whole. One place is yours: S14 step 3.
import { loadCases, ready } from "./evalset.mjs";
import { db } from "../server/db.js";
import { embed, closeModel } from "../server/ai/embed.js";
import { similarity, retrieve, passes, FLOOR } from "../server/ai/kit.js";

const FLOORS = [0.25, 0.3, 0.35, 0.4, 0.45];

await ready();
const posts = db
  .prepare("SELECT posts.id, post_vectors.vector FROM posts JOIN post_vectors ON post_vectors.post_id = posts.id WHERE posts.status = 'shown' ORDER BY posts.id")
  .all()
  .map((row) => ({ id: row.id, vector: JSON.parse(row.vector) }));

// Each case of the ten with every shown post's sim. No floor has touched these yet.
const cases = [];
for (const c of loadCases().ten) {
  const question = await embed(c.q);
  cases.push({ c, scored: posts.map((p) => ({ id: p.id, sim: similarity(question, p.vector) })) });
}

const table = [];
for (const floor of FLOORS) {
  let passed = 0;
  let noMatch = 0; // a good question, and nothing came back
  let wrongPost = 0; // the wrong post came first
  for (const { c, scored } of cases) {
    // S14 step 3, extension c: ask retrieve for 10 at this floor, then add one to the right counter.

  }
  table.push({ floor, passed, noMatch, wrongPost });
}

if (table.every((row) => row.passed + row.noMatch + row.wrongPost === 0)) {
  console.log("Nothing is counted yet. Write your lines at S14 in scripts/sweep.mjs.");
} else {
  console.log("floor  passes  good questions with no match  wrong posts   (" + cases.length + " cases)");
  for (const row of table) {
    console.log("  " + row.floor.toFixed(2) + String(row.passed).padStart(7) + String(row.noMatch).padStart(30) + String(row.wrongPost).padStart(13));
  }
  console.log("Your floor is " + FLOOR.toFixed(2) + " now.");
}
await closeModel();
