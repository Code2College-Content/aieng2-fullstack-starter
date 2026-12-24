// Your tests. Session 8, step 2: finish the first one. The second is yours to write any time.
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

test("a member can't change someone else's post", { todo: "S08 step 2: finish this test, then delete this todo" }, async () => {
  // Arrange: post 1 was written by someone else, not by practice_member.
  // Act: send a change for post 1 as the member. (await server.api("PUT", "/api/posts/1", { title: "Changed" }, { as: "member" }))

  // Assert: the status is 403.

});

test("my second test", { todo: "yours to write" }, async () => {});
