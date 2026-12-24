// Reads your theme folder: the option's words and categories, and your own mine.json.
import fs from "node:fs";
import path from "node:path";
import { THEME } from "./paths.js";

function read(name, fallback) {
  try {
    return JSON.parse(fs.readFileSync(path.join(THEME, name), "utf8"));
  } catch {
    return fallback;
  }
}

// Read when asked for, not once at the start: npm run option can swap the folder while the app runs.
export function categories() {
  return read("theme.json", {}).categories || [];
}
export function readMine() {
  return read("mine.json", null);
}
export function readPack() {
  return {
    posts: (read("posts.json", { posts: [] }).posts) || [],
    members: (read("members.json", { members: [] }).members) || [],
  };
}
