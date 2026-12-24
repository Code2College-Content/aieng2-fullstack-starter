// Reads SPEC.md, the README and EVAL.md for the session check. Read only.
import { readText } from "./lib.mjs";

function section(text, n) {
  const start = text.search(new RegExp("^## " + n + "\\.", "m"));
  if (start === -1) return null;
  const rest = text.slice(start + 3);
  const next = rest.search(/^## /m);
  return next === -1 ? text.slice(start) : text.slice(start, start + 3 + next);
}

function field(block, label) {
  const m = block.match(new RegExp("^" + label.replace(/[()]/g, "\\$&") + "\\s*(.*)$", "m"));
  return m ? m[1].trim() : "";
}

function row(block, id) {
  const line = block.split("\n").find((l) => l.trim().startsWith("| " + id + " "));
  if (!line) return null;
  const cells = line.split("|").slice(1, -1).map((c) => c.trim());
  return { criterion: cells[1] || "", check: cells[2] || "", status: cells[3] || "" };
}

// Section 6, the AI part.
export function readAiPart() {
  const spec = readText("SPEC.md") || "";
  const block = section(spec, 6);
  if (!block) return null;
  return {
    block,
    job: field(block, "The job:"),
    goesIn: field(block, "Goes in:"),
    comesOut: field(block, "Comes out:"),
    example: field(block, "One example (input, then the output I expect):"),
    baseline: field(block, "The baseline, in one sentence:"),
    rule: field(block, "Scoring rule:"),
    ap1: row(block, "AP1"),
    ap2: row(block, "AP2"),
    ap3: row(block, "AP3"),
  };
}

const norm = (s) => String(s).replace(/\s+/g, " ").trim().toLowerCase();

export function specFlag(ai, samples) {
  if (!ai) return "none";
  const filled = [ai.goesIn, ai.comesOut, ai.example, ai.baseline, ai.rule].some((v) => v.length > 0) || (ai.ap1 && ai.ap1.criterion.length > 0);
  if (!filled) return "none";
  const mine = norm(ai.block.replace(/\|[^|\n]*\|\s*$/gm, ""));
  for (const sample of samples) if (norm(sample.replace(/\|[^|\n]*\|\s*$/gm, "")) === mine) return "sample";
  if (samples.some((s) => norm(s).includes(norm(ai.example)) && norm(ai.example).length > 0 && norm(s).includes(norm(ai.baseline)))) return "sample";
  return "own";
}

// Which parts of section 6 are still a sample's words: { example, ap1 }.
export function sameAsSample(ai, samples) {
  const has = (text) => norm(text).length === 0 || samples.some((s) => norm(s).includes(norm(text)));
  return { example: has(ai.example), ap1: has(ai.ap1 ? ai.ap1.criterion : "") };
}

export const EXTENSIONS = { a: "Best of both", c: "Cutoff sweep" };

export function readExtension() {
  const spec = readText("SPEC.md") || "";
  const block = section(spec, 7) || "";
  const name = field(block, "Name:");
  const key = Object.keys(EXTENSIONS).find((k) => name.toLowerCase().includes(EXTENSIONS[k].toLowerCase())) || null;
  return { key, name, why: field(block, "Why this one:") };
}

export function readLimits() {
  const readme = readText("README.md") || "";
  const start = readme.search(/^## Limits/m);
  if (start === -1) return null;
  const block = readme.slice(start);
  const part = (label, next) => {
    const i = block.indexOf(label);
    if (i === -1) return "";
    const rest = block.slice(i + label.length);
    const j = next ? rest.indexOf(next) : -1;
    return (j === -1 ? rest.split(/\n## /)[0] : rest.slice(0, j)).trim();
  };
  return {
    cant: part("What it can't do:", "Where keyword search does as well or better:"),
    keyword: part("Where keyword search does as well or better:", "What a real build would need:"),
    real: part("What a real build would need:", null),
  };
}

export function readShowcase() {
  const readme = readText("README.md") || "";
  const start = readme.search(/^## Showcase/m);
  if (start === -1) return { block: "", filled: false, blanks: ["the Showcase heading"], scores: [], doubled: "", unread: false };
  const rest = readme.slice(start + 3);
  const next = rest.search(/^## /m);
  const block = next === -1 ? readme.slice(start) : readme.slice(start, start + 3 + next);
  const blanks = [];
  if (/<[a-z0-9 ,:.']+>/i.test(block)) blanks.push("a part still in angle brackets");
  if (!/^\*\*[^*]{3,60}\*\*:\s*\S.{20,}/m.test(block)) blanks.push("the title and one sentence");
  if (!/^Option:\s*\S+/m.test(block)) blanks.push("the option");
  if (!/Extension:\s*\S+/m.test(block)) blanks.push("the extension");
  if (!/^AI part:\s*\S.{20,}Baseline:\s*\S.{20,}/m.test(block)) blanks.push("the AI part and its baseline");
  // On my practice cases: baseline 6 of 12, AI part 11 of 12. On my five: baseline 2 of 5, AI part 4 of 5.
  const scores = [...block.matchAll(/(On (?:my|the) [^:|\n]{2,30}):\s*baseline (\d+ of \d+),(?: AI part first \d+ of \d+,)? AI part(?: now)? (\d+ of \d+)/g)].map((m) => ({ label: m[1], baseline: m[2], now: m[3] }));
  if (!scores.length) blanks.push("the scores");
  // A score typed over the line's own "of 12" reads 8 of 12 of 12. A part like that, or any part
  // that doesn't read like the line above, isn't counted as a score.
  const doubled = (block.match(/\b\d+ of \d+ of \d+\b/) || [])[0] || "";
  const unread = (block.match(/On (?:my|the) [^:|\n]{2,30}:\s*baseline/g) || []).length > scores.length;
  if (!/^1\.\s*\S.{20,}/m.test(block) || !/^2\.\s*\S.{20,}/m.test(block)) blanks.push("the two mistakes");
  if (!/^Ship List:\s*\d of 8/m.test(block)) blanks.push("the Ship List count");
  return { block, filled: blanks.length === 0, blanks, scores, doubled, unread };
}

// EVAL.md: the scoring rows, in order. A score cell reads like 8 of 10. Anything else in it is null here.
export function readEval() {
  const text = readText("EVAL.md") || "";
  const score = (cell) => {
    const m = String(cell || "").match(/^(\d+) of (\d+)$/);
    return m ? { passed: Number(m[1]), total: Number(m[2]), score: m[0] } : null;
  };
  const rows = [];
  for (const line of text.split("\n")) {
    if (!/^\|\s*\d+\s*\|/.test(line)) continue;
    const cells = line.split("|").slice(1, -1).map((c) => c.trim());
    rows.push({ run: Number(cells[0]), session: cells[1], version: cells[2] || "", changed: cells[3] || "", ten: score(cells[4]), five: score(cells[5]) });
  }
  return { text, rows };
}
