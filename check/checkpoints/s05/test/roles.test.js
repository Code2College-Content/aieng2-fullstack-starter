// Two tests about the organizer role. They fail until the hide route checks the role (session 8, step 1).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startServer } from "./helpers/server.js";

let server;
before(async () => {
  server = await startServer();
});
after(async () => {
  await server.close();
});

test("a member who tries to hide a post gets 403", async () => {
  const res = await server.api("POST", "/api/posts/3/hide", undefined, { as: "member" });
  assert.equal(res.status, 403);
});

test("after a member tries to hide post 3, everyone still sees it", async () => {
  await server.api("POST", "/api/posts/3/hide", undefined, { as: "member" });
  const list = await server.api("GET", "/api/posts");
  assert.ok(list.body.some((p) => p.id === 3), "post 3 should still be on the list");
});
