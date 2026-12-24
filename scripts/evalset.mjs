// The test set, the versions and EVAL.md, shared by npm run compare, case, score and sweep.
// The set has two parts. The ten (theme/cases.json, and what npm run case ten adds) are for finding fixes.
// My five are yours: they're scored for the AI part once, at the end.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const themeDir = process.env.THEME_DIR || path.join(root, "theme");
export const evalFile = path.join(root, "EVAL.md");
export const FIVE = 5;

export function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return fallback;
  }
}

export function loadCases() {
  const shipped = readJson(path.join(themeDir, "cases.json"), []);
  const mine = readJson(path.join(themeDir, "mine.json"), {}) || {};
  const list = (name) => (Array.isArray(mine[name]) ? mine[name] : []);
  const added = list("added_to_ten");
  const five = list("my_five");
  const ten = [...shipped, ...added];
  return { shipped, added, ten, five, all: [...ten, ...five] };
}

export function isNone(expect) {
  return String(expect).toUpperCase() === "NONE";
}

// Every row of the table in EVAL.md, with the line it's on.
export function evalRows(text = fs.existsSync(evalFile) ? fs.readFileSync(evalFile, "utf8") : "") {
  const rows = [];
  text.split("\n").forEach((line, at) => {
    if (!/^\|\s*\d+\s*\|/.test(line)) return;
    const [run, session, version, changed, ten, five] = line.split("|").slice(1, -1).map((c) => c.trim());
    rows.push({ at, run: Number(run), session, version, changed, ten, five });
  });
  return rows;
}
export const isFinal = (row) => /^final\b/i.test(row.changed);

// Makes sure every post has a vector before a version runs.
export async function ready() {
  const { indexAll } = await import("../server/ai/index.js");
  await indexAll();
}

// Runs one version on one question as a visitor. Gives back { results } or { error }.
export async function runVersion(version, q) {
  if (version === "baseline") {
    const { keywordSearch } = await import("../server/search.js");
    try {
      return { results: keywordSearch(q, null) };
    } catch (error) {
      return { error: error.message };
    }
  }
  const { searchByMeaning } = await import("../server/ai/search.js");
  try {
    const out = await searchByMeaning(q, null, { mode: version === "blend" ? "blend" : "meaning" });
    if (out.off) return { error: "off" };
    if (out.refused) return { error: out.refused };
    return { results: out.results };
  } catch (error) {
    return { error: error.message };
  }
}

// Scores one version on a list of cases. closest is the case that passed with the lowest match number.
export async function scoreCases(version, cases) {
  const { passes } = await import("../server/ai/kit.js");
  let passed = 0;
  let closest = null;
  const failing = [];
  for (const c of cases) {
    const r = await runVersion(version, c.q);
    let ok = false;
    if (!r.error) {
      try {
        ok = passes(r.results, c) === true;
      } catch (error) {
        return { error: "passes stopped: " + error.message };
      }
    }
    const top = r.error ? null : r.results[0];
    if (ok) {
      passed++;
      if (top && typeof top.why === "number" && (!closest || top.why < closest.why)) closest = { q: c.q, id: top.id, why: top.why };
    } else {
      failing.push({ c, got: r.error === "off" ? "nothing, because search by meaning is off (npm run kit has a no in a guard line)" : r.error ? r.error : top ? "post " + top.id + (typeof top.why === "number" ? " (" + top.why.toFixed(3) + ")" : "") : "nothing" });
    }
  }
  return { passed, total: cases.length, failing, closest };
}
