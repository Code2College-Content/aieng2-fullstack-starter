# Keyword search for several words

The finished function for session 5, step 2. Use it when the chat's answer doesn't work. Put it over your `keywordSearch` in `server/search.js`, from `export` to the last bracket, and save.

```js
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
```

Each word goes in three times: once for the title count at the top, then twice for the match. The `status = 'shown'` part keeps hidden posts out.
