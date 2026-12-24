// Four tests that ship with the board. Read the first one: arrange, act, assert.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { startServer } from "./helpers/server.js";

const WRONG = randomUUID();

let server;
before(async () => {
  server = await startServer();
});
after(async () => {
  await server.close();
});

// The worked example.
test("a visitor sees shown posts and never the hidden one", async () => {
  // Arrange: the server above starts from a fresh reset, so post 26 is hidden.
  // Act: ask for the list the way the home page does.
  const res = await server.api("GET", "/api/posts");
  // Assert: it answers 200, and post 26 isn't in it.
  assert.equal(res.status, 200);
  assert.ok(res.body.length > 0);
  assert.ok(!res.body.some((p) => p.id === 26));
});

test("the health route answers ok", async () => {
  const res = await server.api("GET", "/api/health");
  assert.deepEqual(res.body, { ok: true });
});

test("a visitor who isn't signed in can't write a post", async () => {
  const res = await server.api("POST", "/api/posts", { title: "A visitor's post", body: "Written without signing in first.", category: "x" });
  assert.equal(res.status, 401);
});

test("a wrong password gets 401 and the same message as an unknown username", async () => {
  const wrong = await server.api("POST", "/api/signin", { username: "practice_member", password: WRONG });
  const unknown = await server.api("POST", "/api/signin", { username: "nobody_here", password: WRONG });
  assert.equal(wrong.status, 401);
  assert.equal(unknown.status, 401);
  assert.equal(wrong.body.error, unknown.body.error);
});
