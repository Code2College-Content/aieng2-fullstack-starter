// Indexing: storing a vector beside each post, so a search compares numbers instead of running the model on every post.
import { db } from "../db.js";
import { embed } from "./embed.js";
import { postText } from "./text.js";

// Stores (or replaces) one post's vector. It ships working; session 11 calls it from the save route.
export async function indexPost(post) {
  const vector = await embed(postText(post));
  db.prepare("INSERT INTO post_vectors (post_id, vector) VALUES (?, ?) ON CONFLICT(post_id) DO UPDATE SET vector = excluded.vector")
    .run(post.id, JSON.stringify(vector));
  return vector.length;
}

// npm run index: a vector for every post that doesn't have one yet, or for all of them with { all: true }.
export async function indexAll({ all = false, log = () => {} } = {}) {
  const rows = all
    ? db.prepare("SELECT * FROM posts").all()
    : db.prepare("SELECT * FROM posts WHERE id NOT IN (SELECT post_id FROM post_vectors)").all();
  let done = 0;
  for (const row of rows) {
    await indexPost(row);
    done++;
    if (done % 10 === 0) log(done + " of " + rows.length);
  }
  return { indexed: done, total: db.prepare("SELECT COUNT(*) AS n FROM post_vectors").get().n };
}
