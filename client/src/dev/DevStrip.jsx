import { useSyncExternalStore } from "react";
import { devSnapshot, subscribeDev } from "./devtools.js";

let cached = devSnapshot();
function read() {
  const next = devSnapshot();
  if (next.errors !== cached.errors || next.last !== cached.last) cached = next;
  return cached;
}

// Development only: console errors and the last API request, for when developer tools are blocked.
export default function DevStrip() {
  const snap = useSyncExternalStore(subscribeDev, read, read);
  if (!import.meta.env.DEV) return null;
  return (
    <footer className="dev-strip" aria-label="Development strip">
      Console errors: {snap.errors}. Last request: {snap.last || "none yet"}
    </footer>
  );
}
