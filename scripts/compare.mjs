// npm run compare: runs your option's five compare inputs through both versions and prints
// what each returned first, side by side. The last line says how many inputs both versions answered.
import path from "node:path";
import { root, readJson, ready, runVersion } from "./evalset.mjs";

const inputs = (readJson(path.join(root, "theme", "compare.json"), { inputs: [] }).inputs || []).slice(0, 5);
await ready();
const cell = (r) => {
  if (r.error === "off") return "off (session 10's guard)";
  if (r.error) return "error: " + r.error.slice(0, 32);
  if (!r.results.length) return "(nothing)";
  const top = r.results[0];
  return top.id + " " + top.title.slice(0, 26) + (typeof top.why === "number" ? " " + top.why.toFixed(2) : "");
};
let both = 0;
const missed = [];
console.log("#  question".padEnd(44) + "keyword first".padEnd(40) + "meaning first");
for (const [i, q] of inputs.entries()) {
  const k = await runVersion("baseline", q);
  const m = await runVersion("ai", q);
  if (!k.error && !m.error) both++;
  else missed.push(i + 1);
  console.log((String(i + 1) + "  " + q).slice(0, 42).padEnd(44) + cell(k).padEnd(40) + cell(m));
}
console.log("both=" + both + "/" + inputs.length + (missed.length ? "  (not answered by both: input " + missed.join(", ") + ")" : ""));
const { closeModel } = await import("../server/ai/embed.js");
await closeModel();
