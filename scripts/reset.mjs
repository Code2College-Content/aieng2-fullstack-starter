// npm run db:reset: fills the database again, then gives every post its numbers for search by meaning.
// Your app can keep running. If the model can't load, the reset still counts: only search by meaning waits.
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Gives back true when the database was built. Anything that went wrong is already on the screen.
export function reset() {
  const seed = spawnSync(process.execPath, ["server/seed.js"], { cwd: root, encoding: "utf8", stdio: ["ignore", "inherit", "pipe"] });
  if (seed.status !== 0) {
    const first = (seed.stderr || "").split("\n").find((l) => /Error/.test(l)) || "no message";
    console.log("The database couldn't be built. The first error: " + first.trim());
    return false;
  }
  const index = spawnSync(process.execPath, ["scripts/index.mjs"], { cwd: root, stdio: "inherit" });
  if (index.status !== 0) console.log("The board works. Search by meaning waits until npm run index works.");
  return true;
}

// Run by itself (npm run db:reset), not imported. Windows may spell the same path with other capitals.
const self = (file) => path.resolve(file).toLowerCase();
if (process.argv[1] && self(process.argv[1]) === self(fileURLToPath(import.meta.url))) process.exitCode = reset() ? 0 : 1;
