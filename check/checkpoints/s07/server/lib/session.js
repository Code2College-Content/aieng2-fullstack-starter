// Who is asking. A session is a random token in a cookie and a row in the sessions table.
import crypto from "node:crypto";
import { db } from "../db.js";

export const COOKIE = "board_session";
const WEEK = 7 * 24 * 60 * 60 * 1000;

function readCookie(req, name) {
  for (const part of String(req.headers.cookie || "").split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

// After a good sign in: a fresh random token, a row on the server, and an httpOnly cookie.
export function startSession(res, userId) {
  const token = crypto.randomBytes(24).toString("hex");
  db.prepare("INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)").run(token, userId, Date.now());
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: "lax", maxAge: WEEK, path: "/" });
  return token;
}

export function endSession(req, res) {
  const token = readCookie(req, COOKIE);
  if (token) db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
  res.clearCookie(COOKIE, { path: "/" });
}

// Runs before every route: turns the cookie into req.user, or leaves req.user empty.
export function loadUser(req, res, next) {
  const token = readCookie(req, COOKIE);
  req.user = null;
  if (token) {
    const row = db
      .prepare("SELECT users.id, users.username, users.role FROM sessions JOIN users ON users.id = sessions.user_id WHERE sessions.token = ?")
      .get(token);
    if (row) req.user = row;
  }
  next();
}

// Middleware: no session, no entry (401).
export function requireUser(req, res, next) {
  if (!req.user) return res.status(401).json({ error: "Sign in first." });
  next();
}

// Middleware: signed in, but only this role may go on (403).
export function requireRole(role) {
  return (req, res, next) => {
    if (!req.user || req.user.role !== role) return res.status(403).json({ error: "Only an " + role + " can do that." });
    next();
  };
}
