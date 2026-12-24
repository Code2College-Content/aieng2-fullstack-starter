// The Express app: reads JSON bodies, works out who is asking, then hands each request to a route.
import express from "express";
import { router } from "./routes.js";
import { auth } from "./auth.js";
import { search } from "./search.js";
import { loadUser } from "./lib/session.js";

export const app = express();
app.use(express.json());
app.use(loadUser);
app.get("/api/health", (req, res) => res.json({ ok: true }));
app.use(auth);
app.use(search);
app.use(router);
app.use("/api", (req, res) => res.status(404).json({ error: "There's no route for " + req.method + " " + req.originalUrl + "." }));
app.use((error, req, res, next) => {
  console.error(error);
  if (res.headersSent) return next(error);
  res.status(500).json({ error: "The server hit an error: " + String(error.message).split("\n")[0] });
});
