// npm run ready: the last step of getting ready. One line for each thing your first session needs, and
// what to do about anything that's missing. It changes nothing in your project. It only gets the
// packages your app needs when they're missing, and gives Git your name for this project the way
// npm run save does. Your app may be running while it checks: it uses ports of its own.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { root, nodeProblem, getPackages, cloudFolder, git, yourCopy, gitIdentity, knowsYouNow, gitHubTrouble } from "./setup.mjs";

const toFix = [];
const line = (label, sentence, missing = false) => {
  console.log(label.padEnd(9) + sentence);
  if (missing) toFix.push(sentence);
};

// 1. Node and the packages.
const tooOld = nodeProblem("npm run ready");
let packagesIn = false;
if (tooOld) {
  line("node", tooOld, true);
} else {
  const notIn = await getPackages(console.log, "The packages your app needs aren't on this computer yet, so it gets them now. That takes 3 to 8 minutes, once. Leave it running.", "npm run ready");
  if (notIn) line("node", notIn, true);
  else line("node", "Node " + process.versions.node + " works, and the packages your app needs are in.");
  packagesIn = !notIn;
}

// 2. Your app starts and answers, on ports of its own and with a throwaway database, and the model
// behind search by meaning runs on this computer.
async function freePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.on("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}
let modelSeconds = 0;
let modelTried = false;
let model = null;
async function appAnswers() {
  const { CheckServer } = await import("../check/lib.mjs");
  const api = new CheckServer();
  let page = null;
  const printed = [];
  try {
    const seeded = api.reset();
    if (seeded) {
      printed.push(seeded);
      return printed;
    }
    if (!(await api.start())) {
      // What the API printed when it stopped, without Node's own lines about where inside Node it was.
      printed.push(...api.log.split(/\r?\n/).filter((text) => text.trim() && !/^\s+at |^Node\.js v/.test(text)).slice(-12));
      return printed.length ? printed : ["The API didn't answer."];
    }
    const { createServer } = await import("vite");
    const port = await freePort();
    page = await createServer({
      root: path.join(root, "client"),
      configFile: path.join(root, "client", "vite.config.js"),
      server: { host: "127.0.0.1", port, strictPort: true, hmr: false, watch: null, open: false, proxy: { "/api": "http://127.0.0.1:" + api.port } },
      logLevel: "silent",
      clearScreen: false,
    });
    await page.listen();
    const base = "http://127.0.0.1:" + port;
    for (const [address, what] of [["/", "Your page"], ["/src/main.jsx", "Your page's code"], ["/api/health", "Your API, through the page,"]]) {
      const res = await fetch(base + address);
      const text = await res.text();
      if (!res.ok) printed.push(what + " answered " + res.status + ": " + text.split("\n").find((t) => t.trim()));
    }
    if (printed.length) return printed;
    // A sentence the model has never seen, so the model itself loads, the way the first search does.
    modelTried = true;
    model = await import(pathToFileURL(path.join(root, "server", "ai", "embed.js")).href);
    const started = Date.now();
    const vector = await model.embed("Is my computer ready for session 1? " + started);
    if (!vector || vector.length !== 384) printed.push("The model gave " + (vector ? vector.length : "no") + " numbers instead of 384.");
    modelSeconds = Math.max(1, Math.round((Date.now() - started) / 1000));
    return printed;
  } catch (error) {
    printed.push(String((error && error.message) || error).split("\n")[0]);
    return printed;
  } finally {
    if (model) await model.closeModel().catch(() => {});
    if (page) await page.close().catch(() => {});
    await api.stop();
    api.cleanup();
  }
}
if (!packagesIn) {
  line("app", "Your app wasn't tried, because of the line above.");
} else {
  const printed = await appAnswers();
  if (printed.length) {
    console.log(printed.join("\n"));
    if (modelTried) line("app", "Your app starts, but search by meaning doesn't run on this computer: press I'm stuck and paste the lines above.", true);
    else line("app", "Your app didn't start on this computer: press I'm stuck and paste the lines above.", true);
  } else {
    line("app", "Your app starts, its page and its API answer, and search by meaning runs here (the model took " + modelSeconds + (modelSeconds === 1 ? " second" : " seconds") + " to load).");
  }
}

// 3. Your own copy, not Code2College's.
const gitHere = spawnSync("git", ["--version"], { stdio: "ignore", windowsHide: true });
const hasGit = !gitHere.error && gitHere.status === 0;
const copy = yourCopy();
let copyOk = false;
if (!hasGit) line("copy", "Git isn't on this computer yet: install it from git-scm.com, then close VS Code, open it again and type npm run ready.", true);
else if (git(["rev-parse", "--is-inside-work-tree"]) !== "true" || !fs.existsSync(path.join(root, ".git")))
  line("copy", "This folder wasn't cloned from GitHub, so it can't save there: make your private copy with Use this template, then clone it in VS Code.", true);
else if (!copy.url) line("copy", "This project has no GitHub address, so it can't save there: clone your private copy in VS Code with Clone Git Repository.", true);
else if (copy.ours) line("copy", "This is Code2College's project, not your copy: on its GitHub page press Use this template, make your private copy and clone that one.", true);
else {
  line("copy", "This is your own copy: " + copy.name + ".");
  copyOk = true;
}

// 4. The name and email on your saves.
const who = hasGit ? gitIdentity() : null;
if (who) line("git", who.isNew ? knowsYouNow(who) : "Git puts " + who.name + " (" + who.email + ") on your saves.");
else if (hasGit) line("git", "Git doesn't know your name here yet. It takes it from your copy once the copy line is fixed.");
else line("git", "Git's name for your saves comes after Git is on this computer.");

// 5. Saving to GitHub: a real sign in that sends nothing.
if (!copyOk) {
  line("github", "Saving to GitHub wasn't tried, because of the copy line.");
} else {
  const tried = spawnSync("git", ["push", "--dry-run", "origin", "HEAD"], {
    cwd: root,
    encoding: "utf8",
    stdio: ["inherit", "pipe", "pipe"],
    windowsHide: true,
    timeout: 3 * 60 * 1000,
  });
  const said = [tried.stdout, tried.stderr].filter(Boolean).join("\n").trim();
  const trouble = tried.status === 0 ? "" : tried.error ? "slow" : gitHubTrouble(said);
  if (trouble === "") line("github", "GitHub lets this computer save to your copy.");
  else if (trouble === "behind") line("github", "GitHub lets this computer save to your copy. It has a save this computer doesn't, and npm run save brings it in.");
  else if (trouble === "sign in") line("github", "GitHub didn't let this computer in: type npm run ready again and sign in to GitHub when it asks.", true);
  else if (trouble === "slow") line("github", "The sign in to GitHub didn't finish: type npm run ready again and sign in when it asks.", true);
  else if (trouble === "offline") line("github", "This computer couldn't reach GitHub: check that you're online and type npm run ready again.", true);
  else if (trouble === "denied") {
    console.log(said);
    line("github", "GitHub says the account signed in on this computer can't save to this copy: press I'm stuck and paste the lines above.", true);
  } else {
    console.log(said);
    line("github", "Git couldn't try a save to GitHub: press I'm stuck and paste the lines above.", true);
  }
}

// 6. A folder that OneDrive or iCloud Drive doesn't copy while you work.
const cloud = cloudFolder();
if (cloud) line("folder", "This project is in " + cloud + ", which can lock its files while the app runs: clone your copy again into a folder outside " + cloud + ".", true);
else line("folder", "This folder isn't in OneDrive or iCloud Drive.");

console.log("");
if (toFix.length === 0) {
  console.log("Ready for session 1.");
} else {
  console.log("Almost ready: " + toFix.length + (toFix.length === 1 ? " thing" : " things") + " to fix.");
  for (const sentence of toFix) console.log(sentence);
  process.exitCode = 1;
}
