// Where things live. The check and the tests point these somewhere else with environment variables.
import path from "node:path";
import { fileURLToPath } from "node:url";

export const SERVER = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(SERVER, "..");
export const THEME = process.env.THEME_DIR || path.join(ROOT, "theme");
export const DB_PATH = process.env.DB_PATH || path.join(SERVER, "data", "app.db");
export const PRACTICE_FILE = process.env.PRACTICE_FILE || path.join(ROOT, ".practice-accounts");
