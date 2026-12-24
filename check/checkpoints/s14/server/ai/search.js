// Search by meaning. This file ships almost whole: it calls your kit functions in order.
// It stays off until your guard passes its three known answers (npm run kit).
import { db } from "../db.js";
import { embed } from "./embed.js";
import { similarity, retrieve, guard, FLOOR } from "./kit.js";
import { kitOk } from "./kit_check.js";
import * as words from "../search.js"; // for extension a: your keywordSearch from session 5

const OFF = "Search by meaning is off until your guard passes npm run kit.";
let guardPassed = false;

function snippet(body) {
  const text = String(body);
  return text.length > 140 ? text.slice(0, 137).trimEnd() + "..." : text;
}

function storedRows() {
  return db
    .prepare("SELECT posts.id, posts.title, posts.body, posts.status, post_vectors.vector FROM posts JOIN post_vectors ON post_vectors.post_id = posts.id ORDER BY posts.id")
    .all()
    .map((row) => ({ ...row, vector: JSON.parse(row.vector) }));
}

// searchByMeaning("my paper won't come out", req.user) gives back { results } with up to 10 posts, best first.
// It gives back { off } before your guard passes, and { refused } when the guard says no.
// It throws when the model fails, so the route can fall back.
// Tests pass their own embed and rows (a fake embedder), so they need no model and no database.
export async function searchByMeaning(q, user, options = {}) {
  const { mode = "meaning", fail = false } = options;
  const embedder = options.embed || embed;
  if (!guardPassed) {
    guardPassed = await kitOk("guard");
    if (!guardPassed) return { off: OFF };
  }
  const run = async (text) => {
    const question = await embedder(text, { fail });
    const scored = [];
    for (const row of options.rows || storedRows()) {
      // S10 step 4: hidden posts are dropped here, for everyone.
      if (row.status !== "shown" && !(user && user.role === "organizer")) continue;
      scored.push({ id: row.id, sim: similarity(question, row.vector), row });
    }
    // kept holds every post over the floor. Each one has an id and a sim.
    const kept = retrieve(scored, scored.length, FLOOR);
    // wordIds holds the ids keyword search found too. It's empty in every mode but blend.
    const wordIds = mode === "blend" ? new Set(words.keywordSearch(text, user).map((r) => r.id)) : new Set();
    // S14 step 3, extension a: for each p in kept, add 0.15 to p.sim when wordIds.has(p.id).
    for (const p of kept) {
      if (wordIds.has(p.id)) p.sim = p.sim + 0.15;
    }

    return retrieve(kept, 10, FLOOR).map(({ row, sim }) => {
      const out = { id: row.id, title: row.title, snippet: snippet(row.body), why: Math.round(sim * 1000) / 1000 };
      if (mode === "blend") out.both = wordIds.has(row.id);
      if (row.status !== "shown") out.hidden = true;
      return out;
    });
  };
  const result = await guard({ mode, q, run }, user);
  if (result === "error: not allowed" || result === "error: bad input") return { refused: result };
  if (typeof result === "string") throw new Error(result.replace(/^error: /, ""));
  return { results: result };
}
