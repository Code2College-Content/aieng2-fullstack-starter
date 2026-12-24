// The one call into the model: embed(text) gives back 384 numbers for any text.
// You never edit this file. Everything you build calls embed() and nothing else.
// A small open embedding model runs here, from files inside this repository. Remote loading is off,
// so nothing is fetched and no key or account is needed.
// Shipped posts, compare inputs and test cases already have their vectors in shipped_vectors.json,
// so they work even before the model has loaded.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const MODEL = "Xenova/all-MiniLM-L6-v2";
export const DIMS = 384;

let shipped = null;
function shippedVectors() {
  if (!shipped) {
    shipped = new Map();
    const file = path.join(here, "shipped_vectors.json");
    if (fs.existsSync(file)) {
      const data = JSON.parse(fs.readFileSync(file, "utf8"));
      for (const [text, vector] of Object.entries(data.vectors || {})) shipped.set(text, vector);
    }
  }
  return shipped;
}

let loading = null;
async function extractor() {
  if (!loading) {
    loading = (async () => {
      const { pipeline, env } = await import("@huggingface/transformers");
      env.localModelPath = path.join(here, "model") + path.sep;
      env.allowRemoteModels = false;
      env.useBrowserCache = false;
      env.useFSCache = false;
      return pipeline("feature-extraction", MODEL, { dtype: "q8" });
    })();
    loading.catch(() => (loading = null));
  }
  return loading;
}

// Lets a command end cleanly after the model was used: frees the model before the process exits.
export async function closeModel() {
  if (!loading) return;
  try {
    const run = await loading;
    if (run && run.dispose) await run.dispose();
  } catch {
    // nothing to free
  }
  loading = null;
}

export function round(vector) {
  return Array.from(vector, (x) => Math.round(x * 10000) / 10000);
}

// embed("my paper won't come out") gives 384 numbers. With { fail: true } it fails the way a model
// that didn't load would: that is the development only switch behind ?fail=embed.
export async function embed(text, { fail = false } = {}) {
  if (fail) throw new Error("The embedding model isn't available (the ?fail=embed switch is on).");
  const key = String(text);
  const known = shippedVectors().get(key);
  if (known) return known.slice();
  const run = await extractor();
  const out = await run(key, { pooling: "mean", normalize: true });
  return round(out.data);
}
