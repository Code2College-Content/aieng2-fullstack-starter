// Opens your page for the check in a simulated browser window (jsdom), with requests to /api
// going to the check's private copy of your API. Nothing here changes your files.
import path from "node:path";
import { createServer } from "vite";
import { JSDOM, VirtualConsole } from "jsdom";
import { ROOT, sleep, waitFor, nodeFetch } from "./lib.mjs";

export class Pages {
  constructor(server) {
    this.server = server;
    this.vite = null;
    this.errors = [];
    this.requests = [];
  }

  async open() {
    this.vite = await createServer({
      root: path.join(ROOT, "client"),
      configFile: path.join(ROOT, "client", "vite.config.js"),
      server: { middlewareMode: true, hmr: false, watch: null },
      appType: "custom",
      logLevel: "silent",
      clearScreen: false,
    });
    // React looks for a window once, when it loads. Without one it never hears what the check types into a form.
    const { window } = new JSDOM("<!doctype html><html><body></body></html>");
    Object.defineProperty(globalThis, "window", { value: window, configurable: true, writable: true });
    Object.defineProperty(globalThis, "document", { value: window.document, configurable: true, writable: true });
    this.harness = await this.vite.ssrLoadModule(path.join(ROOT, "check", "harness.jsx"));
  }

  async load(rel) {
    return this.vite.ssrLoadModule(rel);
  }

  async close() {
    if (this.vite) await this.vite.close();
  }

  // Renders a component (App by default) at an address and gives back a View.
  async render({ url = "/", component, props = {}, fetchDelay = 0, cookie = null } = {}) {
    const mod = component ? null : await this.load("/src/App.jsx");
    const me = await this.load("/src/lib/useMe.js");
    if (me.resetMeForCheck) me.resetMeForCheck();
    const Component = component || mod.default;
    const vc = new VirtualConsole();
    const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
      url: "http://localhost:5173" + url,
      virtualConsole: vc,
      pretendToBeVisual: true,
    });
    const win = dom.window;
    const server = this.server;
    const requests = this.requests;
    win.fetch = async (input, init = {}) => {
      const target = typeof input === "string" ? input : input.url;
      const u = new URL(target, win.location.href);
      requests.push((init.method || "GET").toUpperCase() + " " + u.pathname);
      if (fetchDelay) await sleep(fetchDelay);
      const sent = { ...init, headers: { ...(init.headers || {}) } };
      if (cookie) sent.headers.Cookie = cookie;
      return nodeFetch(server.base + u.pathname + u.search, sent);
    };
    const dev = await this.load("/src/dev/devtools.js");
    dev.installDevTools(win);
    const saved = {};
    for (const key of ["window", "document", "navigator", "fetch", "HTMLElement", "Node", "Event"]) {
      saved[key] = Object.getOwnPropertyDescriptor(globalThis, key);
    }
    const define = (key, value) =>
      Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
    define("window", win);
    define("document", win.document);
    define("navigator", win.navigator);
    define("fetch", win.fetch);
    define("HTMLElement", win.HTMLElement);
    define("Node", win.Node);
    define("Event", win.Event);
    const errors = [];
    const realError = console.error;
    const realWarn = console.warn;
    console.error = (...args) => errors.push(args.map(String).join(" "));
    console.warn = (...args) => errors.push(args.map(String).join(" "));
    let root;
    let crash = null;
    try {
      root = this.harness.mount(win.document.getElementById("root"), Component, props, url);
    } catch (error) {
      crash = error;
    }
    const restore = () => {
      console.error = realError;
      console.warn = realWarn;
      // The window globals stay defined after a view closes, so React's last scheduled work
      // can finish quietly. The next view replaces them.
      void saved;
    };
    return new View({ win, root, errors, crash, restore, define });
  }
}

export class View {
  constructor({ win, root, errors, crash, restore }) {
    this.win = win;
    this.doc = win.document;
    this.root = root;
    this.errors = errors;
    this.crash = crash;
    this.restoreGlobals = restore;
  }

  // Every piece of text on the page, with a space between elements, the way a reader sees it.
  text() {
    const walker = this.doc.createTreeWalker(this.doc.body, this.win.NodeFilter.SHOW_TEXT);
    const parts = [];
    while (walker.nextNode()) parts.push(walker.currentNode.data);
    return parts.join(" ").replace(/\s+/g, " ").trim();
  }

  cards() {
    return [...this.doc.querySelectorAll("article.card")];
  }

  async settle(timeout = 4000) {
    await sleep(30);
    await waitFor(() => !/\bLoading\b/.test(this.text()), timeout);
    await sleep(60);
  }

  async waitText(text, timeout = 3000) {
    return waitFor(() => this.text().includes(text), timeout);
  }

  find(selector, text) {
    return [...this.doc.querySelectorAll(selector)].find((el) => text === undefined || el.textContent.includes(text));
  }

  async click(el) {
    el.dispatchEvent(new this.win.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
    await sleep(60);
  }

  async go(href) {
    const link = [...this.doc.querySelectorAll("a")].find((a) => a.getAttribute("href") === href);
    if (!link) return false;
    await this.click(link);
    await this.settle();
    return true;
  }

  async fill(el, value) {
    const proto = el.tagName === "TEXTAREA" ? this.win.HTMLTextAreaElement.prototype : this.win.HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value").set.call(el, value);
    el.dispatchEvent(new this.win.Event("input", { bubbles: true }));
    await sleep(20);
  }

  async submit(form) {
    form.dispatchEvent(new this.win.Event("submit", { bubbles: true, cancelable: true }));
    await sleep(250);
  }

  savedCount() {
    const el = this.doc.querySelector('[data-check="saved-count"]');
    if (!el) return null;
    const match = el.textContent.match(/\d+/);
    return match ? Number(match[0]) : null;
  }

  close() {
    try {
      this.root && this.root.unmount();
    } catch {
      // already gone
    }
    this.restoreGlobals();
    this.win.close();
  }
}
