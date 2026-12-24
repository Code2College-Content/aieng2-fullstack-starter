// Development only. Never part of what a visitor sees, and never edited by you.
// 1. Records console errors and the last API request, for the strip at the bottom of the page.
// 2. The fail switch: add ?fail=items to the page's address and every request to /api/items
//    fails the way a stopped server would.
const state = { errors: 0, last: "", listeners: new Set() };

function notify() {
  for (const listener of state.listeners) listener();
}

export function devSnapshot() {
  return { errors: state.errors, last: state.last };
}

export function subscribeDev(listener) {
  state.listeners.add(listener);
  return () => state.listeners.delete(listener);
}

export function installDevTools(win) {
  if (win.__c2cDevTools) return;
  win.__c2cDevTools = true;
  const realFetch = win.fetch.bind(win);
  win.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input.url;
    const method = ((init && init.method) || "GET").toUpperCase();
    const path = new URL(url, win.location.href).pathname;
    const fail = new URLSearchParams(win.location.search).get("fail");
    if (fail && path.startsWith("/api/" + fail)) {
      state.last = method + " " + path + " failed";
      notify();
      throw new TypeError("Failed to fetch");
    }
    try {
      const response = await realFetch(input, init);
      state.last = method + " " + path + " " + response.status;
      notify();
      return response;
    } catch (error) {
      state.last = method + " " + path + " failed";
      notify();
      throw error;
    }
  };
  const realError = win.console.error.bind(win.console);
  win.console.error = (...args) => {
    state.errors += 1;
    notify();
    realError(...args);
  };
  win.addEventListener("error", () => {
    state.errors += 1;
    notify();
  });
}
