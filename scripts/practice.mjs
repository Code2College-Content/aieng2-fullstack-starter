// Reads .practice-accounts (made by npm run db:reset) and signs in, for npm run try ... as me and the tests.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export function practiceAccounts(file = process.env.PRACTICE_FILE || path.join(root, ".practice-accounts")) {
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, "utf8").split("\n").filter(Boolean).map((line) => {
    const [username, password, role] = line.trim().split(/\s+/);
    return { username, password, role };
  });
}

// who is member, organizer or me (your own username from mine.json).
export function pickAccount(who, accounts = practiceAccounts()) {
  if (who === "member") return accounts.find((a) => a.username === "practice_member");
  if (who === "organizer") return accounts.find((a) => a.username === "practice_organizer");
  if (who === "me") return accounts.find((a) => a.username !== "practice_member" && a.username !== "practice_organizer");
  return accounts.find((a) => a.username === who);
}

// Signs in on the API at base and gives back the cookie to send, or null.
export async function signInCookie(base, account) {
  if (!account) return null;
  const res = await fetch(base + "/api/signin", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: account.username, password: account.password }),
  });
  const set = res.headers.get("set-cookie");
  if (res.status !== 200 || !set) return null;
  return set.split(";")[0];
}
