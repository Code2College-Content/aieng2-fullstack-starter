import { useEffect, useState } from "react";
import Card from "../components/Card.jsx";
import { api } from "../lib/api.js";

export default function Home({ theme }) {
  const [category, setCategory] = useState("");
  const [posts, setPosts] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    setFailed(false);
    api
      .posts(category)
      .then(({ status, data }) => {
        if (!live) return;
        if (status !== 200 || !Array.isArray(data)) setFailed(true);
        else setPosts(data);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [category]);

  return (
    <section>
      <p className="intro">{theme.intro}</p>
      <div className="filters" role="group" aria-label="Category">
        {["", ...theme.categories].map((c) => (
          <button key={c || "all"} type="button" className={category === c ? "on" : ""} aria-pressed={category === c} onClick={() => setCategory(c)}>
            {c || "All"}
          </button>
        ))}
      </div>
      {failed ? (
        <p className="error" role="alert">The {theme.nouns.posts} didn't load. Is the API running?</p>
      ) : posts === null ? (
        <p className="loading">Loading</p>
      ) : posts.length === 0 ? (
        <p className="empty">No {theme.nouns.posts} here yet.</p>
      ) : (
        <>
          <p className="count" data-check="count">{posts.length} {posts.length === 1 ? theme.nouns.post : theme.nouns.posts}</p>
          <div className="grid">
            {posts.map((p) => (
              <Card key={p.id} post={p} theme={theme} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
