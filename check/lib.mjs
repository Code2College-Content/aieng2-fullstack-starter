// Helpers for the session check. Read only: you never edit this folder.
import fs from "node:fs";
import path from "node:path";
import net from "node:net";
import os from "node:os";
import { spawn, execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

// Node's own fetch, kept before the page harness swaps in the simulated window's.
export const nodeFetch = globalThis.fetch.bind(globalThis);

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export function readText(rel) {
  const file = path.join(ROOT, rel);
  return fs.existsSync(file) ? fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n") : null;
}

export function readJson(rel) {
  const text = readText(rel);
  if (text === null) return null;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export function git(args) {
  try {
    return execFileSync("git", args, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return null;
  }
}

function firstError(error) {
  const text = String(error.stderr || "") + String(error.stdout || "") + String(error.message || "");
  return text.split(/\r?\n/).map((l) => l.trim()).find((l) => /error/i.test(l)) || text.split(/\r?\n/).find((l) => l.trim());
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function waitFor(test, timeout = 4000, every = 20) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    try {
      if (await test()) return true;
    } catch {
      // keep waiting
    }
    await sleep(every);
  }
  return false;
}

async function freePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.unref();
    probe.on("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

// A private copy of the API for the check: its own port and its own throwaway database,
// so the check never changes your data.
export class CheckServer {
  constructor() {
    this.dir = fs.mkdtempSync(path.join(os.tmpdir(), "c2c-check-"));
    this.dbFile = path.join(this.dir, "check.db");
    this.child = null;
    this.port = 0;
    this.log = "";
  }

  env() {
    return { ...process.env, DB_PATH: this.dbFile, PRACTICE_FILE: path.join(this.dir, "practice"), THEME_DIR: path.join(ROOT, "theme"), PORT: String(this.port) };
  }

  // The reset, then the index, the way the README says.
  reset() {
    this.cookies = {};
    try {
      execFileSync(process.execPath, ["server/seed.js"], { cwd: ROOT, env: this.env(), stdio: "pipe" });
    } catch (error) {
      return firstError(error) || "seed failed";
    }
    try {
      execFileSync(process.execPath, ["scripts/index.mjs"], { cwd: ROOT, env: this.env(), stdio: "pipe" });
    } catch (error) {
      return "npm run index stopped: " + (firstError(error) || "no message");
    }
    return null;
  }

  accounts() {
    const file = path.join(this.dir, "practice");
    if (!fs.existsSync(file)) return [];
    return fs.readFileSync(file, "utf8").split("\n").filter(Boolean).map((line) => {
      const [username, password, role] = line.trim().split(/\s+/);
      return { username, password, role };
    });
  }

  account(who) {
    const list = this.accounts();
    if (who === "member") return list.find((a) => a.username === "practice_member");
    if (who === "organizer") return list.find((a) => a.username === "practice_organizer");
    if (who === "me") return list.find((a) => a.username !== "practice_member" && a.username !== "practice_organizer");
    return list.find((a) => a.username === who);
  }

  // Signs in as a practice account once and keeps the cookie. null when sign in doesn't work yet.
  async cookie(who) {
    if (!this.cookies) this.cookies = {};
    if (who in this.cookies) return this.cookies[who];
    const account = this.account(who);
    let cookie = null;
    if (account) {
      const res = await this.api("POST", "/api/signin", { username: account.username, password: account.password });
      if (res.status === 200 && res.cookie) cookie = res.cookie;
    }
    this.cookies[who] = cookie;
    return cookie;
  }

  async start() {
    if (!this.port) this.port = await freePort();
    this.log = "";
    this.child = spawn(process.execPath, ["server/index.js"], { cwd: ROOT, env: this.env(), stdio: "pipe" });
    this.child.stdout.on("data", (d) => (this.log += d));
    this.child.stderr.on("data", (d) => (this.log += d));
    let exited = false;
    this.child.on("exit", () => (exited = true));
    const ok = await waitFor(async () => {
      if (exited) return true;
      const res = await nodeFetch(this.base + "/api/health");
      return res.ok;
    }, 20000, 50); // a busy codespace can take more than 8 seconds to start the API
    return ok && !exited;
  }

  async stop() {
    if (!this.child) return;
    const child = this.child;
    this.child = null;
    if (child.exitCode !== null) return;
    await new Promise((resolve) => {
      child.on("exit", resolve);
      child.kill("SIGTERM");
      setTimeout(resolve, 2000);
    });
  }

  get base() {
    return "http://127.0.0.1:" + this.port;
  }

  async api(method, url, body, { as = null, cookie = null } = {}) {
    const options = { method, headers: {} };
    const sendCookie = cookie || (as ? await this.cookie(as) : null);
    if (sendCookie) options.headers.Cookie = sendCookie;
    if (body !== undefined) {
      options.headers["Content-Type"] = "application/json";
      options.body = typeof body === "string" ? body : JSON.stringify(body);
    }
    try {
      const res = await nodeFetch(this.base + url, options);
      const text = await res.text();
      let json;
      try {
        json = JSON.parse(text);
      } catch {
        json = undefined;
      }
      const set = res.headers.get("set-cookie");
      return { status: res.status, json, text, cookie: set ? set.split(";")[0] : null, ms: 0 };
    } catch (error) {
      return { status: 0, json: undefined, text: String(error.message) };
    }
  }

  // Windows keeps the database file locked for a moment after the API ends, so it tries again.
  // A folder left behind in the temp folder never fails the check.
  cleanup() {
    try {
      fs.rmSync(this.dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
    } catch {
      // left for the system to clear
    }
  }
}

// The check line's last token: four letters or digits worked out from the line and the product's name.
export async function lineCode(text, name) {
  const { createHash } = await import("node:crypto");
  const hex = createHash("sha1").update(text + "|" + name).digest("hex");
  return BigInt("0x" + hex.slice(0, 12)).toString(36).slice(-4).padStart(4, "0");
}
