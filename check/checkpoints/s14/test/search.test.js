// Tests of the AI part with a fake embedder: fixed vectors, so no model and the same result every time.
import { test } from "node:test";
import assert from "node:assert/strict";
import { searchByMeaning } from "../server/ai/search.js";
import { fakeEmbed, fakeRows } from "./helpers/fakeEmbed.js";
import { kitOk } from "../server/ai/kit_check.js";

// Search by meaning stays off until your guard passes (session 10), so these tests wait for it.
const waiting = (await kitOk("guard")) ? false : "search by meaning is off until session 10's guard passes";

const rows = fakeRows([
  { id: 1, vector: [1, 0, 0] },
  { id: 2, vector: [0, 1, 0] },
  { id: 3, vector: [0.8, 0.6, 0] },
]);

// The worked example: the post whose vector points the same way as the question comes first.
test("the closest post comes first", { skip: waiting }, async () => {
  const embed = fakeEmbed({ "fix my printer": [1, 0, 0] });
  const out = await searchByMeaning("fix my printer", null, { embed, rows });
  assert.equal(out.results[0].id, 1);
});

// Your question gets these numbers: [0.25, 0, 0.97]. That's 0.25 like post 1, just under your floor of 0.30.
test("say no: a question just under the floor gets no results", async () => {
  const embed = fakeEmbed({ "how do I bake bread": [0.25, 0, 0.97] });
  const out = await searchByMeaning("how do I bake bread", null, { embed, rows });
  assert.equal(out.results.length, 0);
});

test("my second regression test", { todo: "the extension of session 13" }, async () => {});
