// Every request the page makes goes through here. Each one answers { status, data }.
async function send(method, url, body) {
  const options = { method, headers: {}, credentials: "same-origin" };
  if (body !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }
  const res = await fetch(url, options);
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data };
}

export const api = {
  posts: (category) => send("GET", "/api/posts" + (category ? "?category=" + encodeURIComponent(category) : "")),
  post: (id) => send("GET", "/api/posts/" + id),
  create: (post) => send("POST", "/api/posts", post),
  change: (id, fields) => send("PUT", "/api/posts/" + id, fields),
  remove: (id) => send("DELETE", "/api/posts/" + id),
  hide: (id) => send("POST", "/api/posts/" + id + "/hide"),
  signUp: (username, password) => send("POST", "/api/signup", { username, password }),
  signIn: (username, password) => send("POST", "/api/signin", { username, password }),
  signOut: () => send("POST", "/api/signout"),
  me: () => send("GET", "/api/me"),
  search: (q, mode) => {
    // Development only: ?fail=embed on the page's address is passed on to the search route.
    const fail = new URLSearchParams(window.location.search).get("fail") === "embed" ? "&fail=embed" : "";
    return send("GET", "/api/search?q=" + encodeURIComponent(q) + "&mode=" + encodeURIComponent(mode) + fail);
  },
};
