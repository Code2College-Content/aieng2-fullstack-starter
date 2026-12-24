// Your kit. You write one function at a time, and npm run kit tells you if it's right.
// A function you haven't written yet stops with a line that names its session and step.
export const FLOOR = 0.35; // the lowest match that still counts, from session 7 on

// Session 3, step 1. Multiply the pairs, then add them up.
export function dot(a, b) {
  let total = 0;
  for (let i = 0; i < a.length; i++) {
    total += a[i] * b[i];
  }
  return total;
}

// Session 3, step 2. The dot of the two lists, divided by both lengths.
export function similarity(a, b) {
  return dot(a, b) / (Math.sqrt(dot(a, a)) * Math.sqrt(dot(b, b)));
}

// This one ships written. It turns scores into parts that add up to 1: a bigger score gets a bigger part.
export function weights(scores) {
  const raised = scores.map((score) => Math.exp(score));
  const total = raised.reduce((sum, x) => sum + x, 0);
  return raised.map((x) => x / total);
}

// Session 7, step 1. scored is a list of { id, sim }.
// Keep the ones at the floor or over it, put the best first, and give back at most k.
export function retrieve(scored, k, floor) {
  const kept = scored.filter((item) => item.sim >= floor);
  kept.sort((a, b) => b.sim - a.sim);
  return kept.slice(0, k);
}

// Session 10, step 1. request is { mode, q, run }. Check the mode, then the question, then run it.
const ALLOWED = ["keyword", "meaning", "blend"]; // the list
export async function guard(request, user) {
  if (typeof request.q !== "string") return "error: bad input";
  request.q = request.q.trim();
  if (!ALLOWED.includes(request.mode)) return "error: not allowed";
  if (request.q.length < 2 || request.q.length > 200) return "error: bad input";
  return request.run(request.q, user);
}

// Session 12, step 1. Does this list of results pass this case?
export function passes(results, testCase) {
  if (testCase.expect === "NONE") return results.length === 0;
  return results.length > 0 && results[0].id === testCase.expect;
}
