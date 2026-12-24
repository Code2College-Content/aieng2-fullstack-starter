// npm run try GET /api/posts
// npm run try POST /api/posts '{"title":"...","body":"...","category":"..."}' as me
// Sends one request to your running API and prints the status and the body.
// End the line with as member, as organizer or as me to sign in with a practice account first.
import { pickAccount, practiceAccounts, signInCookie } from "./practice.mjs";

const args = process.argv.slice(2);
const WHO = ["member", "organizer", "me"];
// The last word says who. npm keeps a word like --as for itself, so only the name has to arrive.
let as = null;
if (args.length > 2 && WHO.includes(args[args.length - 1])) {
  as = args.pop();
  if (/^(--)?as$/.test(args[args.length - 1])) args.pop();
}
let [method = "", path = "", body] = args;
// Git Bash on Windows can turn /api/posts into C:/Program Files/Git/api/posts. What you typed starts at /api.
if (process.platform === "win32" && /^[A-Za-z]:[\\/]/.test(path)) {
  const typed = path.replace(/\\/g, "/").match(/\/api([/?].*)?$/);
  if (typed) path = typed[0];
}
if (!method || !path.startsWith("/")) {
  console.log("Use it like this: npm run try GET /api/posts, or end the line with as member, as organizer or as me.");
  process.exit(1);
}
const base = "http://127.0.0.1:" + (process.env.PORT || 3001);
const options = { method: method.toUpperCase(), headers: {} };
if (body !== undefined) {
  options.headers["Content-Type"] = "application/json";
  options.body = body;
}
try {
  if (as) {
    const accounts = practiceAccounts();
    const account = pickAccount(as, accounts);
    if (!account) {
      if (as === "me" && accounts.length) console.log("Your mine.json has no username of your own yet. Type npm run mine.");
      else console.log("No practice accounts yet. Type npm run db:reset. (It makes them once hashPassword is written, in session 4.)");
      process.exit(1);
    }
    const cookie = await signInCookie(base, account);
    if (!cookie) {
      console.log("Signing in as " + account.username + " didn't work. A reset makes fresh passwords: type npm run db:reset, then try again.");
      process.exit(1);
    }
    options.headers.Cookie = cookie;
    console.log("(signed in as " + account.username + ")");
  }
  const started = Date.now();
  const response = await fetch(base + encodeURI(path), options);
  const text = await response.text();
  console.log(response.status + " " + response.statusText + "  (" + (Date.now() - started) + " ms)");
  try {
    console.log(JSON.stringify(JSON.parse(text), null, 2));
  } catch {
    if (text) console.log(text);
  }
} catch (error) {
  const cause = error.cause && (error.cause.code || error.cause.message);
  console.log("No answer from your API. Is npm run dev running?");
  console.log("(" + error.message + (cause ? ": " + cause : "") + ")");
  process.exitCode = 1;
}
