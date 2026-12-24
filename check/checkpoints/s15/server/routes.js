// The board's routes for posts. Each one: what it takes in, what it refuses, what it saves, what it sends back.
import { Router } from "express";
import { db } from "./db.js";
import { categories } from "./theme.js";
import { requireUser, requireRole } from "./lib/session.js";
import { indexPost } from "./ai/index.js";

export const router = Router();

const LIST = `SELECT posts.id, posts.title, posts.body, posts.category, posts.tag, posts.helped, posts.status,
  posts.author_id, COALESCE(users.username, posts.author_name) AS author, posts.created_at
  FROM posts LEFT JOIN users ON users.id = posts.author_id`;

function one(id) {
  return db.prepare(LIST + " WHERE posts.id = ?").get(id);
}

// The list on the home page. ?category=Network narrows it to one category.
router.get("/api/posts", (req, res) => {
  const category = req.query.category;
  // S02 step 2: when a category was asked for, answer with only that category's shown posts here.
  // Its query is like the one below, with one more test: the category goes in through a ?.
  if (category) {
    const rows = db.prepare(LIST + " WHERE posts.status = 'shown' AND posts.category = ? ORDER BY posts.created_at DESC, posts.id DESC").all(category);
    return res.json(rows);
  }
  const rows = db.prepare(LIST + " WHERE posts.status = 'shown' ORDER BY posts.created_at DESC, posts.id DESC").all();
  res.json(rows);
});

router.get("/api/posts/:id", (req, res) => {
  const row = one(Number(req.params.id));
  const organizer = req.user && req.user.role === "organizer";
  if (!row || (row.status !== "shown" && !organizer)) return res.status(404).json({ error: "There's no post with that id." });
  res.json(row);
});

// S01: save a new post
router.post("/api/posts", requireUser, async (req, res) => {
  const title = String(req.body.title || "").trim();
  const body = String(req.body.body || "").trim();
  const category = req.body.category;
  if (title.length < 3 || title.length > 80) {
    return res.status(400).json({ error: "Title must be 3 to 80 characters." });
  }
  if (body.length < 20 || body.length > 600) {
    return res.status(400).json({ error: "Body must be 20 to 600 characters." });
  }
  if (!categories().includes(category)) {
    return res.status(400).json({ error: "Pick one of the four categories." });
  }
  const info = db
    .prepare("INSERT INTO posts (title, body, category, author_id) VALUES (?, ?, ?, ?)")
    .run(title, body, category, req.user.id);
  const row = db.prepare("SELECT * FROM posts WHERE id = ?").get(info.lastInsertRowid);
  // S11 step 2: the post is saved by now. Give it its numbers here, in a try and catch.
  try {
    await indexPost(row);
  } catch (error) {
    console.warn("not indexed yet:", row.id);
  }

  res.status(201).json(row);
});

// Change a post's title or body.
router.put("/api/posts/:id", requireUser, (req, res) => {
  const row = one(Number(req.params.id));
  if (!row) return res.status(404).json({ error: "There's no post with that id." });
  // S06 step 3: the owner check goes here. row is the post, req.user is who's asking.
  // Not the author? Answer 403 with "You can only change your own posts."
  if (row.author_id !== req.user.id) return res.status(403).json({ error: "You can only change your own posts." });

  const title = req.body.title === undefined ? row.title : String(req.body.title).trim();
  const body = req.body.body === undefined ? row.body : String(req.body.body).trim();
  if (title.length < 3 || title.length > 80) return res.status(400).json({ error: "Title must be 3 to 80 characters." });
  if (body.length < 20 || body.length > 600) return res.status(400).json({ error: "Body must be 20 to 600 characters." });
  db.prepare("UPDATE posts SET title = ?, body = ? WHERE id = ?").run(title, body, row.id);
  res.json(one(row.id));
});

// Remove a post.
router.delete("/api/posts/:id", requireUser, (req, res) => {
  const id = Number(req.params.id);
  // S06 step 4: load the post with one(id). No post? 404, the way the change route does it.
  const row = one(id);
  if (!row) return res.status(404).json({ error: "There's no post with that id." });

  // S06 step 4: the owner check, 403 with "You can only remove your own posts."
  if (row.author_id !== req.user.id) return res.status(403).json({ error: "You can only remove your own posts." });

  db.prepare("DELETE FROM posts WHERE id = ?").run(id);
  res.status(204).end();
});

// Hide a post from everyone but an organizer.
// S08 step 1: only an organizer may hide. Add requireRole("organizer") after requireUser.
router.post("/api/posts/:id/hide", requireUser, requireRole("organizer"), (req, res) => {
  const row = one(Number(req.params.id));
  if (!row) return res.status(404).json({ error: "There's no post with that id." });
  db.prepare("UPDATE posts SET status = 'hidden' WHERE id = ?").run(row.id);
  res.json({ id: row.id, status: "hidden" });
});
