// Starts a private copy of your API for a test file: its own port, its own throwaway database
// built by the reset, and its own practice accounts. Tests never touch your real data.
import fs from "node:fs";
import os from "node:os";
import net from "node:net";
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { practiceAccounts, pickAccount } from "../../scripts/practice.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

function freePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.on("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

export async function startServer() {
  const serverDir = process.env.C2C_SERVER_DIR || path.join(root, "server");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "board-test-"));
  const port = await freePort();
  const env = { ...process.env, DB_PATH: path.join(dir, "test.db"), PRACTICE_FILE: path.join(dir, "practice"), PORT: String(port) };
  execFileSync(process.execPath, [path.join(serverDir, "seed.js")], { env, stdio: "pipe" });
  const child = spawn(process.execPath, [path.join(serverDir, "index.js")], { env, stdio: "pipe" });
  const base = "http://127.0.0.1:" + port;
  for (let i = 0; i < 200; i++) {
    try {
      if ((await fetch(base + "/api/health")).ok) break;
    } catch {
      await new Promise((r) => setTimeout(r, 25));
    }
  }
  const accounts = practiceAccounts(env.PRACTICE_FILE);
  const cookies = {};

  async function cookieFor(who) {
    if (who in cookies) return cookies[who];
    const account = pickAccount(who, accounts);
    let cookie = null;
    if (account) {
      const res = await fetch(base + "/api/signin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: account.username, password: account.password }),
      });
      const set = res.headers.get("set-cookie");
      if (res.status === 200 && set) cookie = set.split(";")[0];
    }
    cookies[who] = cookie;
    return cookie;
  }

  // api("PUT", "/api/posts/1", { title: "Changed" }, { as: "member" }) gives back { status, body }.
  async function api(method, url, body, { as } = {}) {
    const headers = {};
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (as) {
      const cookie = await cookieFor(as);
      if (cookie) headers.Cookie = cookie;
    }
    const res = await fetch(base + url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    return { status: res.status, body: json };
  }

  async function close() {
    await new Promise((resolve) => {
      child.on("exit", resolve);
      child.kill("SIGTERM");
      setTimeout(resolve, 1500);
    });
    fs.rmSync(dir, { recursive: true, force: true });
  }

  return { api, close, base };
}
