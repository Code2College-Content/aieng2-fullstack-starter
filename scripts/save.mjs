// npm run save "what I did": stages, commits and pushes. npm run save v1 (or v2) also tags that version.
// A tag stays where it is. npm run save v2 again moves it to what you have now.
// When GitHub has a save this computer doesn't have (from a codespace or another computer), it brings
// that save in first and then sends yours. When both changed the same lines, it sends nothing and your
// files stay as they were. On a computer where Git doesn't know you yet, it gives this project your
// GitHub username and the GitHub address that keeps your email private (scripts/setup.mjs).
import { execFileSync } from "node:child_process";
import { root, git as maybe, gitIdentity, knowsYouNow, gitHubTrouble } from "./setup.mjs";

const message = process.argv.slice(2).join(" ").trim();
if (message === "") {
  console.log('Add a message: npm run save "what I did"');
  process.exit(1);
}
const version = (message.match(/^(v[12])( again)?$/) || [])[1];
const again = Boolean(version) && message.endsWith(" again");
const quiet = (args) => execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], windowsHide: true }).trim();
// Prints the command, so you see the Git behind the save. Gives back "" when it worked, or what Git said.
const tryGit = (args) => {
  console.log("$ git " + args.map((a) => (a.includes(" ") ? '"' + a + '"' : a)).join(" "));
  try {
    quiet(args);
    return "";
  } catch (error) {
    return [error.stdout, error.stderr].map((text) => String(text || "").trim()).filter(Boolean).join("\n") || String(error.message);
  }
};
const stop = (said, sentence) => {
  console.log("Git stopped: " + said);
  if (sentence) console.log(sentence);
  process.exit(1);
};
const git = (args) => {
  const said = tryGit(args);
  if (said) stop(said);
};
// Why GitHub didn't take the save, in one sentence. Your save is safe on this computer either way.
const notSent = (said) =>
  ({
    behind: "GitHub got another save while this one was on its way, so nothing was sent: type npm run save again.",
    denied: "Your work is saved here, but GitHub says the account signed in on this computer can't save to this copy. Press I'm stuck and paste the lines above.",
    "sign in": "GitHub didn't let this computer in, so your work is saved here but not on GitHub: type npm run save again and sign in to GitHub when it asks.",
    offline: "This computer couldn't reach GitHub, so your work is saved here but not there yet: type npm run save again when you're online.",
  })[gitHubTrouble(said)] || "Your work is saved here, but it isn't on GitHub yet. Run the same line again.";

const who = gitIdentity();
if (who && who.isNew) console.log(knowsYouNow(who));
const address = maybe(["config", "--get", "remote.origin.url"]);

git(["add", "-A"]);
const changed = quiet(["diff", "--cached", "--name-only"]) !== "";
if (changed) git(["commit", "-q", "-m", version ? "Version " + version.slice(1) : message]);
let tagMoved = false;
if (version) {
  const there = quiet(["tag", "--list", version]) !== "";
  if (!there || again) {
    git(there ? ["tag", "-f", version] : ["tag", version]);
    tagMoved = true;
  } else {
    console.log("You have the tag " + version + " already, so it stays where it is. To move it here: npm run save " + version + " again");
  }
}
const hasRemote = quiet(["remote"]).split("\n").includes("origin");
// Nothing new, and GitHub already has every save: one sentence, nothing to send.
if (!changed && !tagMoved && (!hasRemote || maybe(["rev-list", "--count", "@{u}..HEAD"]) === "0")) {
  console.log(hasRemote ? "Nothing new to save since your last save, and GitHub already has it." : "Nothing new to save since your last save.");
  process.exit(0);
}
if (!changed) console.log(version ? "Nothing new to save since your last save." : "Nothing new since your last save, so this sends your earlier saves to GitHub.");
let broughtIn = false;
if (hasRemote) {
  let said = tryGit(["push", "-q", "origin", "HEAD"]);
  if (said && gitHubTrouble(said) === "behind") {
    // GitHub has a save this computer doesn't have: it comes in first, then yours goes out.
    const pulled = tryGit(["pull", "-q", "--no-rebase", "--no-edit", "--no-tags", "origin", maybe(["rev-parse", "--abbrev-ref", "HEAD"])]);
    if (pulled) {
      if (maybe(["rev-parse", "-q", "--verify", "MERGE_HEAD"]) !== "") {
        maybe(["merge", "--abort"]);
        stop(pulled, "Your work is saved on this computer, but GitHub has a save that changed the same lines, so nothing was sent and your files are as they were: press I'm stuck and paste these lines.");
      }
      stop(pulled, notSent(pulled));
    }
    broughtIn = true;
    if (tagMoved) quiet(["tag", "-f", version]);
    said = tryGit(["push", "-q", "origin", "HEAD"]);
  }
  if (said) stop(said, notSent(said));
  if (version) {
    said = tryGit(["push", "-q", ...(again || broughtIn ? ["-f"] : []), "origin", "refs/tags/" + version]);
    if (said) stop(said, notSent(said));
  }
} else {
  console.log("No GitHub remote here, so nothing was pushed.");
}
if (broughtIn) console.log("GitHub had a save this computer didn't have (from a codespace or another computer), so it came in first.");
console.log("Saved.");
if (again) console.log(version + " is on this save now. Run npm run check " + (version === "v2" ? "freeze" : "s08") + " again.");

// The last line is your repository's own address, the one to share. It never holds a sign in.
if (hasRemote) {
  const at = address.match(/github\.com[:/]([^/]+\/[^/]+?)(\.git)?\/?$/);
  console.log("Your repository: " + (at ? "https://github.com/" + at[1] : address.replace(/\/\/[^/@]*@/, "//")));
}
