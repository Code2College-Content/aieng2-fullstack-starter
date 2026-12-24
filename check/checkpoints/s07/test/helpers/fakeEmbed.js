// A fake embedder for tests of the AI part: fixed vectors you choose, so a test is fast and gives
// the same result every time. No model, no database.
export function fakeEmbed(table) {
  return async (text) => {
    if (!(text in table)) throw new Error("The fake embedder has no vector for: " + text);
    return table[text];
  };
}

// Posts for searchByMeaning to search, each with the vector you choose.
export function fakeRows(list) {
  return list.map((p) => ({ id: p.id, title: p.title || "Post " + p.id, body: p.body || "A post for a test.", status: p.status || "shown", vector: p.vector }));
}
