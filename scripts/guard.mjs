// npm run guard: sends every request in requests.txt straight into your guard, with a pretend search,
// and prints what your guard did with each. One request a line: {"mode": "meaning", "q": "printer jam"}
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as kit from "../server/ai/kit.js";

const file = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "requests.txt");
if (typeof kit.guard !== "function") {
  console.log("guard is not a function: put export in front of it in server/ai/kit.js.");
  process.exit(1);
}
const lines = fs.existsSync(file) ? fs.readFileSync(file, "utf8").split("\n").map((l) => l.trim()).filter(Boolean) : [];
if (!lines.length) console.log('requests.txt is empty. Put one request on each line: {"mode": "meaning", "q": "printer jam"}');

for (const [i, line] of lines.entries()) {
  const n = i + 1;
  let request = null;
  try {
    request = JSON.parse(line);
  } catch {
    request = null;
  }
  if (!request || typeof request !== "object" || Array.isArray(request)) {
    console.log(n + " isn't a request. It needs curly brackets, and double quotes around every word: " + line);
    continue;
  }
  let did;
  try {
    did = await kit.guard({ ...request, run: async () => "runs" }, null);
  } catch (error) {
    if (/not written yet/.test(error.message)) {
      console.log(error.message);
      process.exit(1);
    }
    console.log(n + " stopped your guard with an error (" + error.message.split("\n")[0] + "): " + line);
    continue;
  }
  console.log(n + " " + (did === undefined ? "nothing came back, so one path has no return" : String(did)).padEnd(20) + " " + line);
}
