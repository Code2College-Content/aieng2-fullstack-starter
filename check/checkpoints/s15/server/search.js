// Search: keyword search (the baseline) and search by meaning (the AI part), behind one route.
// GET /api/search?q=<text>&mode=<keyword or meaning>
import { Router } from "express";
import { db } from "./db.js";
import { searchByMeaning } from "./ai/search.js";

export const search = Router();

export class NotBuilt extends Error {}

function snippet(body) {
  const text = String(body);
  return text.length > 140 ? text.slice(0, 137).trimEnd() + "..." : text;
}

export function shape(row, why) {
  const out = { id: row.id, title: row.title, snippet: snippet(row.body), why };
  if (row.status && row.status !== "shown") out.hidden = true;
  return out;
}

// S05 step 1: between the quotes write when a post matches: its title or its body holds the word.
// Write ? where the word goes. The word itself goes in through .all() below.
const RULE = "title LIKE ? OR body LIKE ?";

// Keyword search for one word. Posts with the word in the title come first, then the highest
// helped number, then the newest. At most 10. Step 2 makes it work for several words.
export function keywordSearch(q, user) {
  // One pattern a word: "guest wifi" makes %guest% and %wifi%.
  const words = q.toLowerCase().split(/\s+/).filter(Boolean).map((w) => "%" + w + "%");
  // Every word has to be in the title or in the body.
  const match = words.map(() => "(title LIKE ? OR body LIKE ?)").join(" AND ");
  const allInTitle = words.map(() => "title LIKE ?").join(" AND ");
  const rows = db
    .prepare(
      "SELECT id, title, body, status, (" + allInTitle + ") AS in_title FROM posts WHERE status = 'shown' AND " + match +
        " ORDER BY in_title DESC, helped DESC, created_at DESC, id DESC LIMIT 10"
    )
    .all(...words, ...words.flatMap((w) => [w, w]));
  return rows.map((row) => shape(row, "words"));
}

// Development only: ?fail=embed makes the model fail the way one that didn't load would.
function failSwitch(req) {
  return process.env.NODE_ENV !== "production" && req.query.fail === "embed";
}

// What a visitor reads when search by meaning is down.
const DOWN = "Search by meaning isn't available right now. Showing keyword results.";

search.get("/api/search", async (req, res) => {
  const q = String(req.query.q || "").trim();
  const mode = String(req.query.mode || "keyword");
  if (q.length < 2 || q.length > 200) return res.status(400).json({ error: "Type 2 to 200 characters to search." });
  if (mode === "keyword") {
    try {
      return res.json({ mode: "keyword", results: keywordSearch(q, req.user), note: null });
    } catch (error) {
      if (error instanceof NotBuilt) return res.status(501).json({ error: error.message });
      throw error;
    }
  }
  let out;
  // S11 step 1: put a try around the next line. In its catch, answer with keyword results and DOWN.
  try {
    out = await searchByMeaning(q, req.user, { mode, fail: failSwitch(req) });
  } catch (error) {
    return res.json({ mode: "keyword", results: keywordSearch(q, req.user), note: DOWN });
  }
  if (out.off) return res.json({ mode, results: [], note: out.off });
  if (out.refused) return res.status(400).json({ error: out.refused === "error: not allowed" ? "That search mode isn't on the list." : "Type 2 to 200 characters to search." });
  res.json({ mode, results: out.results, note: out.results.length ? null : "No good match for that." });
});
