// Who is signed in, shared by every page. refreshMe() asks the server again after a sign in or out.
import { useEffect, useSyncExternalStore } from "react";
import { api } from "./api.js";

let me = undefined;
const listeners = new Set();

export async function refreshMe() {
  try {
    const { data } = await api.me();
    me = (data && data.user) || null;
  } catch {
    me = null;
  }
  for (const l of listeners) l();
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// The session check renders pages one after another in one process, so it starts each one fresh.
export function resetMeForCheck() {
  me = undefined;
}

export function useMe() {
  const value = useSyncExternalStore(subscribe, () => me, () => me);
  useEffect(() => {
    if (me === undefined) refreshMe();
  }, []);
  return value;
}
