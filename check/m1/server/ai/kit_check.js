// The known answers for the kit slot. npm run kit prints them, the session check reads them,
// and search by meaning stays off until guard passes its three. You never edit this file.
import * as kit from "./kit.js";

const near = (a, b) => Math.abs(a - b) < 0.0015;
const fmt = (x) => (typeof x === "number" ? String(Math.round(x * 1000) / 1000) : String(x));

async function attempt(fn) {
  try {
    return { value: await fn() };
  } catch (error) {
    const text = String(error.message).split("\n")[0];
    const lost = text.match(/kit\.(\w+) is not a function/);
    return { error: lost ? lost[1] + " is not a function: put export in front of it" : text };
  }
}

const TABLE = [
  { name: "dot", session: 3, step: 1, cases: [
    ["dot([1,2,3],[4,5,6])", () => kit.dot([1, 2, 3], [4, 5, 6]), 32],
    ["dot([2,0],[0,5])", () => kit.dot([2, 0], [0, 5]), 0],
    ["dot([1,1,1],[2,2,2])", () => kit.dot([1, 1, 1], [2, 2, 2]), 6],
  ] },
  { name: "similarity", session: 3, step: 2, cases: [
    ["similarity([1,2,2],[2,1,2])", () => kit.similarity([1, 2, 2], [2, 1, 2]), 0.889],
    ["similarity([3,4],[6,8])", () => kit.similarity([3, 4], [6, 8]), 1.0],
    ["similarity([1,0],[0,1])", () => kit.similarity([1, 0], [0, 1]), 0.0],
  ] },
  { name: "weights", session: 5, cases: [
    ["weights([0,0])", () => kit.weights([0, 0]), [0.5, 0.5]],
    ["weights([1,0])", () => kit.weights([1, 0]), [0.731, 0.269]],
    ["weights([2,1,0])", () => kit.weights([2, 1, 0]), [0.665, 0.245, 0.09]],
  ] },
  { name: "retrieve", session: 7, step: 1, cases: [
    ["retrieve(D .10 B .50 A .70 C .40, k 3, floor .35)", () => ids(kit.retrieve(sample(), 3, 0.35)), "A, B, C"],
    ["retrieve(same table, k 2, floor .35)", () => ids(kit.retrieve(sample(), 2, 0.35)), "A, B"],
    ["retrieve(every value under .35, k 3)", () => ids(kit.retrieve([{ id: "A", sim: 0.3 }, { id: "B", sim: 0.2 }, { id: "C", sim: 0.1 }], 3, 0.35)), "nothing"],
  ] },
  { name: "guard", session: 10, step: 1, cases: [
    ["guard(a good request)", () => kit.guard({ mode: "meaning", q: "printer offline", run: async () => "runs" }, null), "runs"],
    ["guard(a mode off the list)", () => kit.guard({ mode: "delete", q: "printer offline", run: async () => "runs" }, null), "error: not allowed"],
    ["guard(a one character question)", () => kit.guard({ mode: "meaning", q: "x", run: async () => "runs" }, null), "error: bad input"],
  ] },
  { name: "passes", session: 12, step: 1, cases: [
    ["passes(first result is the expected post)", () => verdict(kit.passes([{ id: 4 }, { id: 1 }], { q: "q", expect: 4 })), "pass"],
    ["passes(no results and the answer is NONE)", () => verdict(kit.passes([], { q: "q", expect: "NONE" })), "pass"],
    ["passes(expected post is second)", () => verdict(kit.passes([{ id: 1 }, { id: 4 }], { q: "q", expect: 4 })), "fail"],
    ["passes(a result when the answer is NONE)", () => verdict(kit.passes([{ id: 4 }], { q: "q", expect: "NONE" })), "fail"],
    ["passes(no results and a post is expected)", () => verdict(kit.passes([], { q: "q", expect: 4 })), "fail"],
  ] },
];

function sample() {
  return [{ id: "D", sim: 0.1 }, { id: "B", sim: 0.5 }, { id: "A", sim: 0.7 }, { id: "C", sim: 0.4 }];
}
function ids(list) {
  if (!Array.isArray(list)) return "not a list";
  return list.length ? list.map((x) => (x && typeof x === "object" ? x.id : x)).join(", ") : "nothing";
}
function verdict(v) {
  return v === true ? "pass" : v === false ? "fail" : "not true or false";
}

function same(got, want) {
  if (Array.isArray(want)) return Array.isArray(got) && got.length === want.length && got.every((g, i) => near(g, want[i]));
  if (typeof want === "number") return typeof got === "number" && near(got, want);
  return got === want;
}

// Runs every known answer. Gives back one row per function: written, ok, and a line per answer.
export async function runKit() {
  const out = [];
  for (const fn of TABLE) {
    const lines = [];
    let written = true;
    let ok = true;
    for (const [label, call, want] of fn.cases) {
      const r = await attempt(call);
      if (r.error !== undefined) {
        if (/not written yet/.test(r.error)) written = false;
        ok = false;
        lines.push({ label, got: r.error, want: Array.isArray(want) ? "(" + want.map(fmt).join(", ") + ")" : fmt(want), ok: false });
        continue;
      }
      const good = same(r.value, want);
      if (!good) ok = false;
      const show = (v) => (Array.isArray(v) ? "(" + v.map(fmt).join(", ") + ")" : fmt(v));
      lines.push({ label, got: show(r.value), want: show(want), ok: good });
    }
    out.push({ name: fn.name, session: fn.session, step: fn.step, written, ok: written && ok, lines });
  }
  return out;
}

export async function kitOk(name) {
  const rows = await runKit();
  const row = rows.find((r) => r.name === name);
  return Boolean(row && row.ok);
}
