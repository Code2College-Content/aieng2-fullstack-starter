// What npm run dev, npm run ready and npm run save share: the Node this project needs, the packages
// your app needs, where this folder is, your copy on GitHub, and the name Git puts on your saves.
// Only Node's own modules here, so it works before the packages are in.
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const onWindows = process.platform === "win32";

// The oldest Node this project's packages take is 22.22. Node 24, Node 26 and the LTS from nodejs.org
// are all newer.
export const OLDEST_NODE = [22, 22];
export function nodeProblem(command) {
  const [major, minor] = process.versions.node.split(".").map(Number);
  const [needMajor, needMinor] = OLDEST_NODE;
  if (major > needMajor || (major === needMajor && minor >= needMinor)) return "";
  return "You have Node " + process.versions.node + ", and this project needs Node " + OLDEST_NODE.join(".") + " or newer: get the LTS from nodejs.org, then close VS Code, open it again and type " + command + ".";
}

// The packages your app needs. They come once on each computer, and again when the package list changes.
const modules = path.join(root, "node_modules");
const installedNote = path.join(modules, ".installed-for");
function packageList() {
  const hash = createHash("sha256").update(process.platform + " " + process.arch + "\n");
  for (const rel of ["package.json", "package-lock.json", "client/package.json", "server/package.json"]) {
    try {
      hash.update(fs.readFileSync(path.join(root, rel), "utf8").replace(/\r\n/g, "\n"));
    } catch {
      hash.update("no " + rel);
    }
  }
  return hash.digest("hex").slice(0, 20);
}
export function havePackages() {
  return ["vite", "better-sqlite3", "express", "react", "jsdom", "@huggingface/transformers", "onnxruntime-node"].every((name) => fs.existsSync(path.join(modules, name, "package.json")));
}
function upToDate() {
  if (!havePackages()) return false;
  try {
    return fs.readFileSync(installedNote, "utf8").trim() === packageList();
  } catch {
    // No note yet: npm install ran by itself (a codespace runs it when it's made). npm's own record
    // is newer than the lock file when that install is current.
    try {
      const current = fs.statSync(path.join(modules, ".package-lock.json")).mtimeMs >= fs.statSync(path.join(root, "package-lock.json")).mtimeMs;
      if (current) fs.writeFileSync(installedNote, packageList());
      return current;
    } catch {
      return false;
    }
  }
}
// npm's own program, run by this Node. On Windows npm is npm.cmd, which Node can't start by itself.
function npm(args) {
  const cli = process.env.npm_execpath || "";
  const options = { cwd: root, encoding: "utf8", maxBuffer: 1 << 26, windowsHide: true };
  if (/\.c?js$/.test(cli)) return spawnSync(process.execPath, [cli, ...args], options);
  return spawnSync(onWindows ? "npm.cmd" : "npm", args, { ...options, shell: onWindows });
}
// Gets the packages when they're missing or the package list changed, after one line that says so.
// Gives back "" when they're in, or the sentence that says what went wrong.
export async function getPackages(say, firstLine, command) {
  if (upToDate()) return "";
  say(havePackages() ? "The package list changed, so it gets the packages your app needs. That takes about a minute." : firstLine);
  // .npmrc says the same: every package comes ready made, so npm builds nothing on this computer.
  // --no-save: npm gets what package-lock.json lists and leaves that file as it is, whichever npm this computer has.
  const result = npm(["install", "--no-save", "--ignore-scripts", "--no-audit", "--no-fund", "--loglevel=error"]);
  if (result.status === 0 && havePackages()) {
    fs.writeFileSync(installedNote, packageList());
    return "";
  }
  const said = [result.stdout, result.stderr, result.error && result.error.message].filter(Boolean).join("\n");
  if (/ENOTFOUND|EAI_AGAIN|ETIMEDOUT|ECONNRESET|ECONNREFUSED|ENETUNREACH|EHOSTUNREACH|network|proxy|certificate|CERT_|SELF_SIGNED/i.test(said) || !(await registryAnswers()))
    return "This computer couldn't download the packages from the npm registry, which some school networks block: check that you're online and type " + command + " again, or work in a codespace today.";
  const lines = said.split("\n").map((line) => line.trimEnd()).filter(Boolean);
  console.log(lines.slice(-15).join("\n"));
  return "The packages didn't install. Press I'm stuck and paste the lines above.";
}

// Whether the npm registry answers this computer at all. Some npm versions stop without saying why.
async function registryAnswers() {
  try {
    await fetch(process.env.npm_config_registry || "https://registry.npmjs.org/", { method: "HEAD", signal: AbortSignal.timeout(10000) });
    return true;
  } catch {
    return false;
  }
}

// OneDrive and iCloud Drive copy every file while the app writes it, and they can lock your database.
// This goes by the folder's path only.
export function cloudFolder() {
  const here = root + path.sep;
  const own = [process.env.OneDrive, process.env.OneDriveConsumer, process.env.OneDriveCommercial].filter(Boolean);
  if (/[\\/]OneDrive( - [^\\/]*|-[^\\/]*)?[\\/]/i.test(here) || own.some((dir) => here.toLowerCase().startsWith(dir.toLowerCase() + path.sep)))
    return "OneDrive";
  if (/[\\/](Mobile Documents|iCloudDrive|iCloud Drive)[\\/]|com~apple~CloudDocs/i.test(here)) return "iCloud Drive";
  return "";
}

// Git, quietly. Gives back what it printed, or "" when it failed.
export function git(args) {
  try {
    return execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], windowsHide: true }).trim();
  } catch {
    return "";
  }
}

// Your copy on GitHub, from this project's address (remote.origin.url).
export function yourCopy() {
  const url = git(["config", "--get", "remote.origin.url"]);
  const match = url.match(/github\.com[:/]+([A-Za-z0-9-]+)\/([^/\s]+?)(\.git)?\/?$/i);
  const owner = match ? match[1] : "";
  return { url, owner, name: match ? owner + "/" + match[2] : url, ours: owner.toLowerCase() === "code2college-content" };
}

// The name and email Git puts on your saves. On a computer where Git doesn't know you yet, this project
// gets your GitHub username and the GitHub address that keeps your email private, for this project only.
// Gives back { name, email, isNew }, or null when there's no name and no copy of yours to take it from.
export function gitIdentity() {
  let name = git(["config", "user.name"]);
  let email = git(["config", "user.email"]);
  if (name && email) return { name, email, isNew: false };
  const copy = yourCopy();
  if (!copy.owner || copy.ours) return null;
  if (!name) git(["config", "user.name", (name = copy.owner)]);
  if (!email) git(["config", "user.email", (email = copy.owner + "@users.noreply.github.com")]);
  return { name, email, isNew: true };
}
export const knowsYouNow = (who) => "Git didn't know you on this computer yet, so this project now saves as " + who.name + " (" + who.email + ").";

// What kind of trouble Git had with GitHub, from what it printed.
export function gitHubTrouble(said) {
  if (/\[rejected\]|non-fast-forward|fetch first|Updates were rejected/i.test(said)) return "behind";
  if (/denied to|returned error: 403|Repository not found|returned error: 404/i.test(said)) return "denied";
  if (/Authentication failed|could not read (Username|Password)|terminal prompts disabled|Logon failed|Invalid username or (password|token)|returned error: 401|No anonymous write access|Permission denied \(publickey/i.test(said))
    return "sign in";
  if (/Could not resolve host|Failed to connect|Connection timed out|Connection reset|Couldn't connect|unable to access|timed out/i.test(said)) return "offline";
  return "other";
}
