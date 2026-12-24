// npm run score baseline "first run"     scores keyword search on the ten and on your five, and writes a row of EVAL.md
// npm run score ai "what I changed"      scores search by meaning on the ten. Your five wait for the end
// npm run score blend "extension a"      scores Best of both (extension a) on the ten
// npm run score ai dry                   prints the same and writes no row
// npm run score kept   (or undone)       says on the last row what you did with that change
// npm run score final                    once: the baseline and the version you kept, on the ten and on your five
import fs from "node:fs";
import { evalFile, evalRows, isFinal, isNone, loadCases, ready, scoreCases } from "./evalset.mjs";

const NAMES = { baseline: "Baseline", ai: "AI part", blend: "AI part, blend" };
const args = process.argv.slice(2);
// npm reads --dry as its own --dry-run and keeps it from the script, so the setting it leaves behind counts too.
const dry = args.includes("--dry") || args[args.length - 1] === "dry" || process.env.npm_config_dry_run === "true";
const [first = "", ...rest] = args.filter((a, i) => a !== "--dry" && !(a === "dry" && i === args.length - 1));
const words = rest.join(" ").trim();

const stop = (text) => {
  console.log(text);
  process.exit(1);
};
const read = () => fs.readFileSync(evalFile, "utf8");
if (!fs.existsSync(evalFile)) stop("EVAL.md is missing. Get it back with: git checkout HEAD -- EVAL.md");

// ---------------------------------------------------------------- kept or undone, on the last row
if (first === "kept" || first === "undone") {
  const rows = evalRows();
  const row = rows[rows.length - 1];
  if (!row || /^Baseline/.test(row.version) || isFinal(row)) stop("The last row of EVAL.md isn't a change you tried, so there's nothing to mark.");
  const changed = row.changed.replace(/,?\s*\b(kept|undone)\b\s*$/i, "") + ", " + first;
  const lines = read().split("\n");
  const cells = lines[row.at].split("|");
  cells[4] = " " + changed + " ";
  lines[row.at] = cells.join("|");
  fs.writeFileSync(evalFile, lines.join("\n"));
  console.log("Run " + row.run + " in EVAL.md now says: " + changed);
  process.exit(0);
}

const final = first === "final" || words === "final";
if (!final && !NAMES[first]) stop('Use it like this: npm run score baseline "first run", npm run score ai "what I changed", or npm run score final. Add dry at the end to write no row.');
if (!final && !dry && !words) stop("Say what changed since the last run: npm run score " + first + ' "what I changed". Just trying? npm run score ' + first + " dry");
// The page's line has a blank for what you changed. It goes into EVAL.md as you typed it.
if (/_{3,}/.test(words)) stop("Fill in the blank first.");

// ---------------------------------------------------------------- scoring
const { ten, five } = loadCases();
let last = "";

async function run(version, sets) {
  const out = {};
  for (const [name, cases] of sets) {
    const r = await scoreCases(version, cases);
    if (r.error) throw new Error(r.error);
    out[name] = r;
    console.log(NAMES[version] + ", " + name + ": " + r.passed + " of " + r.total + " pass.");
    for (const f of r.failing) console.log('  fails: "' + f.c.q + '" expected ' + (isNone(f.c.expect) ? "nothing" : "post " + f.c.expect) + ", got " + f.got);
  }
  const closest = Object.values(out).map((r) => r.closest).filter(Boolean).sort((a, b) => a.why - b.why)[0];
  if (closest) last = 'Closest pass: "' + closest.q + '" found post ' + closest.id + " at " + closest.why.toFixed(3) + ".";
  return out;
}

function writeRow(session, version, changed, tenCell, fiveCell) {
  let text = read();
  const { ten, five, added, shipped, all } = loadCases();
  const no = all.filter((c) => isNone(c.expect)).length;
  text = text.replace(/^Test set: .*$/m, "Test set: the ten hold " + ten.length + " cases (" + shipped.length + " shipped, " + added.length + " added), my five hold " + five.length + ". For " + no + " of them the right answer is no.");
  const lines = text.split("\n");
  const rows = evalRows(text);
  let at = rows.length ? rows[rows.length - 1].at : lines.findIndex((l) => /^\|\s*-{3}/.test(l));
  if (at === -1) throw new Error("EVAL.md has no table. Get it back with: git checkout HEAD -- EVAL.md");
  const number = rows.length ? Math.max(...rows.map((r) => r.run)) + 1 : 1;
  lines.splice(at + 1, 0, "| " + [number, session, NAMES[version], changed.replaceAll("|", "/"), tenCell, fiveCell].join(" | ") + " |");
  fs.writeFileSync(evalFile, lines.join("\n"));
  console.log("Wrote run " + number + " to EVAL.md.");
}
const cell = (r) => r.passed + " of " + r.total;

async function main() {
  const rows = evalRows();
  if (final && !dry && rows.some(isFinal)) {
    console.log("EVAL.md says final already. Your five are scored once, so keep that result.");
    console.log("Only if that run was broken: delete the rows that say final in EVAL.md, then run this again.");
    process.exitCode = 1;
    return;
  }
  if (final && !five.length) {
    console.log('You have no cases of your own yet. Write five first: npm run case mine "your question" 4');
    process.exitCode = 1;
    return;
  }
  await ready();
  if (final) {
    // The version you kept: Best of both when its extension row says kept, Meaning in every other case.
    const extension = rows.filter((r) => /blend/.test(r.version) && /extension/i.test(r.changed)).pop();
    const version = first === "ai" || first === "blend" ? first : extension && /\bkept\b/i.test(extension.changed) ? "blend" : "ai";
    if (dry) {
      console.log("final has no dry run: seeing your five's result is the final run.");
      process.exitCode = 1;
      return;
    }
    const sets = [["the ten", ten], ["your five", five]];
    const base = await run("baseline", sets);
    const best = await run(version, sets);
    writeRow(14, "baseline", "final", cell(base["the ten"]), cell(base["your five"]));
    writeRow(14, version, "final", cell(best["the ten"]), cell(best["your five"]));
  } else if (first === "baseline") {
    const out = await run("baseline", [["the ten", ten], ["your five", five]]);
    if (!dry) writeRow(12, "baseline", words, cell(out["the ten"]), cell(out["your five"]));
  } else {
    const out = await run(first, [["the ten", ten]]);
    console.log("Your five: saved for the end.");
    const later = first === "blend" || /^(fix:|extension)/i.test(words) || rows.some((r) => /^(fix:|extension)/i.test(r.changed));
    if (!dry) {
      writeRow(later ? 14 : 13, first, words, cell(out["the ten"]), "saved for the end");
      if (!/^(first run|extension c)/i.test(words) && !/\b(kept|undone)\b/i.test(words)) console.log("Did you change something? Type npm run score kept or npm run score undone.");
    }
  }
  if (dry) console.log("Dry run: no row in EVAL.md.");
  if (last) console.log(last);
}

try {
  await main();
} catch (error) {
  console.log("Scoring stopped: " + error.message);
  process.exitCode = 1;
}
const { closeModel } = await import("../server/ai/embed.js");
await closeModel();
