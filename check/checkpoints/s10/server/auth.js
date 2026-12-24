// Accounts: sign up, sign in, sign out, and who am I.
import { Router } from "express";
import { db } from "./db.js";
import { hashPassword, verifyPassword } from "./lib/passwords.js";
import { startSession, endSession } from "./lib/session.js";

export const auth = Router();

function checkSignUp(username, password) {
  if (username.length < 3 || username.length > 20) return { field: "username", error: "Pick a made up username of 3 to 20 characters." };
  if (username.includes("@")) return { field: "username", error: "A username can't hold an @. Make one up, never an email." };
  if (!/^[A-Za-z0-9_]+$/.test(username)) return { field: "username", error: "Use only letters, digits and _ in a username." };
  if (password.length < 8) return { field: "password", error: "Use a practice password of 8 or more characters." };
  if (password.length > 200) return { field: "password", error: "Use a practice password of 200 characters or fewer." };
  return null;
}

auth.post("/api/signup", (req, res) => {
  const username = String(req.body.username || "").trim();
  const password = String(req.body.password || "");
  const problem = checkSignUp(username, password);
  if (problem) return res.status(400).json(problem);
  if (db.prepare("SELECT id FROM users WHERE username = ?").get(username)) {
    return res.status(400).json({ field: "username", error: "That username is taken. Pick another." });
  }
  let hash;
  try {
    hash = hashPassword(password);
  } catch (error) {
    if (/isn't written yet/.test(error.message)) return res.status(501).json({ error: "Not built yet. Session 4." });
    throw error;
  }
  const info = db
    .prepare("INSERT INTO users (username, password_hash, role, created_at) VALUES (?, ?, 'member', ?)")
    .run(username, hash, Date.now());
  startSession(res, info.lastInsertRowid);
  res.status(201).json({ username, role: "member" });
});

auth.post("/api/signin", (req, res) => {
  const username = String(req.body.username || "").trim();
  const password = String(req.body.password || "");
  const user = db.prepare("SELECT * FROM users WHERE username = ?").get(username);
  // S04 step 2: take out the line below. The end of sign in goes in its place.
  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: "Wrong username or password." });
  }
  startSession(res, user.id);
  res.json({ username: user.username });
});

auth.post("/api/signout", (req, res) => {
  endSession(req, res);
  res.json({ ok: true });
});

auth.get("/api/me", (req, res) => {
  res.json({ user: req.user ? { id: req.user.id, username: req.user.username, role: req.user.role } : null });
});
