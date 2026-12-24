// npm run dev: starts your page (port 5173) and your API (port 3001) together. Requests to /api go on
// to your API. On a laptop it opens the page in your browser. In a codespace the editor opens it.
// Before that it checks your Node version and gets the packages your app needs when they're missing
// or the package list changed (scripts/setup.mjs), and it fills your database when it's empty. It
// starts your API again each time you save a file in server/ or theme/, also after a mistake stopped
// it. It never clears this terminal, so an error stays on the screen. Only in a codespace it prints a
// line every 10 minutes and stops itself after 60 minutes with no changed file, so a forgotten
// codespace doesn't use up your free hours. On a laptop the app stays on until you stop it.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { root, nodeProblem, getPackages, cloudFolder } from "./setup.mjs";

const inCodespace = process.env.CODESPACES === "true";
const onWindows = process.platform === "win32";
const MINUTE = 60 * 1000;
const lineEvery = Number(process.env.DEV_LINE_MS) || 10 * MINUTE;
const stopAfter = Number(process.env.DEV_STOP_MS) || 60 * MINUTE;
const say = (text) => console.log("\n" + text + "\n");

const tooOld = nodeProblem("npm run dev");
if (tooOld) {
  say(tooOld);
  process.exit(1);
}

const cloud = cloudFolder();
if (cloud) say("This project is in " + cloud + ", which can lock its files while the app runs. If you ever see a file that's locked or busy, clone your copy again into a folder outside " + cloud + ".");

const notIn = await getPackages(say, "First start on this computer, so it gets the packages your app needs. That takes 3 to 8 minutes, once. Leave it running.", "npm run dev");
if (notIn) {
  say(notIn);
  process.exit(1);
}

// The packages are here now, so the parts that use them can load.
const { default: Database } = await import("better-sqlite3");
const { DB_PATH } = await import("../server/paths.js");
const { reset } = await import("./reset.mjs");
const started = Date.now();
const children = [];

function hasPosts() {
  if (!fs.existsSync(DB_PATH)) return false;
  const db = new Database(DB_PATH);
  try {
    return Boolean(db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'posts'").get());
  } finally {
    db.close();
  }
}

const pageAddress = "http://localhost:5173/";
const hello = () =>
  say((inCodespace ? "" : "Your page opens in your browser: " + pageAddress + "\n") +
    "This is the app terminal. Leave it running. Open another one with + for every other command.");

function start(label, command, args, cwd, onText) {
  const child = spawn(command, args, { cwd, env: { ...process.env, FORCE_COLOR: "1" }, windowsHide: true });
  const tag = "[" + label + "] ";
  const write = (stream) => (chunk) => {
    for (const line of chunk.toString().split(/\r?\n/)) {
      if (line.trim() !== "") stream.write(tag + line + "\n");
    }
    if (onText) onText(chunk.toString());
  };
  child.stdout.on("data", write(process.stdout));
  child.stderr.on("data", write(process.stderr));
  children.push(child);
  return child;
}

// Ends a program this script started. On Windows that includes the programs it started itself.
function end(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  if (onWindows) spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore", windowsHide: true });
  else child.kill("SIGTERM");
}

if (!hasPosts()) {
  console.log("First start: filling your board with its posts.");
  reset(); // it says what's wrong, and the app starts either way
}

// Your API. It starts again whenever you save a file in server/ or theme/. This script watches those
// folders itself, so a file with a mistake in it is watched too, and the fixed file brings the API back.
let api = null;
let stopping = false;
let changed = new Set();
let pause = null;

function startApi() {
  let printed = "";
  const child = start("api", process.execPath, ["server/index.js"], root, (text) => {
    printed = (printed + text).slice(-20000);
  });
  api = child;
  child.on("exit", (code) => {
    if (api === child) api = null;
    if (child.restarting || stopping || !code) return;
    if (printed.includes("EADDRINUSE")) return stopForPort(stopSentence(printed));
    say(stopSentence(printed));
  });
}

// Every place in what a program printed that points into this project: [file, line].
// It reads Mac and Linux paths, Windows paths and file:// addresses.
function places(text) {
  const out = [];
  for (const match of text.matchAll(/(file:\/\/)?((?:\/?[A-Za-z]:)?[\\/][^\s:()'"]+):(\d+)/g)) {
    let file = match[2];
    if (match[1]) {
      file = file.replace(/^\/([A-Za-z]:)/, "$1");
      try {
        file = decodeURIComponent(file);
      } catch {
        // not an encoded address
      }
    }
    out.push([path.relative(root, path.resolve(root, file)).split(path.sep).join("/"), match[3]]);
  }
  return out;
}

// Why the API stopped: the first file of yours named in what it printed, with its line.
function stopSentence(printed) {
  const plain = printed.replace(/\x1b\[[0-9;]*m/g, "");
  if (plain.includes("EADDRINUSE"))
    return "Your API stopped because another program already uses port " + (process.env.PORT || 3001) + ". Is npm run dev running in another terminal too?";
  const place = places(plain).find(([rel]) => /^(server|theme)\//.test(rel));
  const where = place ? "The mistake is in " + place[0] + ", line " + place[1] + "." : "The lines above say which file has the mistake.";
  return "Your API stopped. " + where + " Fix it and save the file, and your API starts again by itself.";
}

function restartApi() {
  const files = [...changed];
  changed = new Set();
  console.log("[api] " + (files.length === 1 ? files[0] : files.length + " files") + " changed, so your API starts again.");
  const old = api;
  if (!old) return startApi();
  if (old.restarting) return; // the API that starts next reads the newest files anyway
  old.restarting = true;
  old.once("exit", startApi);
  old.kill("SIGTERM");
  setTimeout(() => {
    if (old.exitCode === null && old.signalCode === null) old.kill("SIGKILL");
  }, 3000).unref();
}

// Every file under server/ and theme/, except the database's and the model's: those aren't yours to edit.
const skip = [path.join(root, "server", "data"), path.join(root, "server", "ai", "model")];
function noticed(full) {
  if (stopping || skip.some((s) => full === s || full.startsWith(s + path.sep)) || full.split(path.sep).includes("node_modules")) return;
  if (/^\.|~$|\.swp$|\.tmp$/.test(path.basename(full))) return;
  changed.add(path.relative(root, full).split(path.sep).join("/"));
  clearTimeout(pause);
  pause = setTimeout(restartApi, 300);
}
// On Windows and on a Mac one watcher sees a whole folder, so a folder inside it can be deleted, as
// npm run checkpoint does. Windows can't delete a folder that has a watcher of its own.
// In a codespace (Linux) every folder gets its own watcher.
function watchTree(top) {
  if (process.platform === "linux") return watchFolder(top);
  try {
    fs.watch(top, { recursive: true }, (event, name) => {
      if (name) noticed(path.join(top, String(name)));
    }).on("error", () => {});
  } catch {
    watchFolder(top);
  }
}
function watchFolder(dir) {
  if (skip.includes(dir) || path.basename(dir) === "node_modules") return;
  try {
    const watcher = fs.watch(dir, (event, name) => {
      if (name) noticed(path.join(dir, String(name)));
    });
    watcher.on("error", () => watcher.close()); // a folder that was deleted
  } catch {
    return; // a folder that's gone
  }
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) watchFolder(path.join(dir, entry.name));
  }
}

startApi();
for (const name of ["server", "theme"]) watchTree(path.join(root, name));

// On a laptop the page opens in your browser, once, when it's ready.
function openPage(url) {
  if (inCodespace || process.env.DEV_NO_OPEN) return;
  const [command, args] = onWindows ? ["cmd", ["/c", "start", "", url]] : process.platform === "darwin" ? ["open", [url]] : ["xdg-open", [url]];
  try {
    spawn(command, args, { stdio: "ignore", windowsHide: true }).on("error", () => {});
  } catch {
    // no browser to open: the address is in the line below
  }
}

// The hello line comes after the page's own lines, so it's the last thing on the screen.
let greeted = false;
let pagePrinted = "";
const page = start("page", process.execPath, [path.join(root, "node_modules", "vite", "bin", "vite.js")], path.join(root, "client"), (text) => {
  pagePrinted = (pagePrinted + text).slice(-20000);
  if (greeted || !text.includes("Local")) return;
  greeted = true;
  openPage(pageAddress);
  setTimeout(hello, 300);
});
page.on("exit", (code) => {
  if (!code || stopping) return;
  if (/Port 5173 is (already )?in use/i.test(pagePrinted.replace(/\x1b\[[0-9;]*m/g, "")))
    stopForPort("Your page didn't start because another program already uses port 5173. Is npm run dev running in another terminal too?");
  else process.stderr.write("[page] stopped with code " + code + "\n");
});

// Another program has a port this app needs, so nothing here can run: its sentence, and the terminal is free again.
function stopForPort(sentence) {
  if (stopping) return;
  say(sentence);
  stopAll(1);
}

function stopAll(code) {
  stopping = true;
  for (const child of children) end(child);
  process.exit(code === 1 ? 1 : 0);
}
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, stopAll);

// When a file of yours last changed. The database and the model don't count.
function lastChange() {
  let newest = 0;
  const look = (full) => {
    let stat;
    try {
      stat = fs.statSync(full);
    } catch {
      return;
    }
    if (!stat.isDirectory()) {
      newest = Math.max(newest, stat.mtimeMs);
      return;
    }
    for (const name of fs.readdirSync(full)) {
      if (!["node_modules", "data", "model"].includes(name)) look(path.join(full, name));
    }
  };
  for (const name of ["client/src", "server", "test", "theme", "SPEC.md", "EVAL.md", "NOTES.md", "README.md", "requests.txt"]) look(path.join(root, name));
  return Math.min(newest, Date.now());
}

// The 60 minutes count from the start or from the last changed file, never from output.
function stopWhenQuiet() {
  const left = Math.max(started, lastChange()) + stopAfter - Date.now();
  if (left > 0) {
    setTimeout(stopWhenQuiet, left);
    return;
  }
  const span = stopAfter >= MINUTE ? Math.round(stopAfter / MINUTE) + " minutes" : stopAfter / 1000 + " seconds";
  say("No file changed for " + span + ", so your app stopped itself. That saves your free codespace hours.\nWant it back? Type npm run dev.");
  stopAll();
}

// Only in a codespace. GitHub stops a codespace after 30 minutes with no typing and no terminal
// output, and using the page prints nothing, so this line keeps it awake while you work. The stop
// after 60 quiet minutes ends a codespace that was forgotten.
if (inCodespace) {
  setInterval(() => console.log("Still running. Your page is on port 5173."), lineEvery);
  setTimeout(stopWhenQuiet, stopAfter);
}
