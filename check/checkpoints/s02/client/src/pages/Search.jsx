import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import ModeSwitch from "../components/ModeSwitch.jsx";
import { api } from "../lib/api.js";

// The search page. The address holds the question and the mode: /search?q=printer&mode=meaning
export default function Search({ theme }) {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") || "";
  const mode = params.get("mode") || "keyword";
  const [text, setText] = useState(q);
  const [answer, setAnswer] = useState(null);

  useEffect(() => {
    if (!q) {
      setAnswer(null);
      return;
    }
    let live = true;
    setAnswer({ loading: true });
    api
      .search(q, mode)
      .then(({ status, data }) => live && setAnswer({ status, ...(data || {}) }))
      .catch(() => live && setAnswer({ status: 0, error: "The search didn't reach the API. Is it running?" }));
    return () => {
      live = false;
    };
  }, [q, mode]);

  function go(nextQ, nextMode) {
    const keep = new URLSearchParams(params);
    keep.set("q", nextQ);
    keep.set("mode", nextMode);
    setParams(keep);
  }

  return (
    <section>
      <h1>Search the {theme.nouns.posts}</h1>
      <form className="search-form" onSubmit={(e) => { e.preventDefault(); if (text.trim()) go(text.trim(), mode); }}>
        <label>
          What do you need?
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={200} />
        </label>
        <button type="submit">Search</button>
      </form>
      <ModeSwitch mode={mode} onChange={(m) => (q ? go(q, m) : go(text.trim() || "", m))} />
      <div className="results" data-check="results">
        {!q ? (
          <p className="hint">Type a question, then pick Keyword or Meaning.</p>
        ) : !answer || answer.loading ? (
          <p className="loading">Searching</p>
        ) : answer.status !== 200 ? (
          <p className="error" role="alert">{answer.error || "The search didn't work (" + answer.status + ")."}</p>
        ) : (
          <>
            {answer.note && <p className="note" data-check="note">{answer.note}</p>}
            {answer.results.length === 0 ? (
              answer.mode === "keyword" ? (
                <p className="empty">No {theme.nouns.posts} hold those words.</p>
              ) : (
                !answer.note || answer.note === "No good match for that." ? (
                  <button type="button" onClick={() => go(q, "keyword")}>Try these words as a keyword search</button>
                ) : null
              )
            ) : (
              <ol className="result-list">
                {answer.results.map((r) => (
                  <li key={r.id} data-id={r.id}>
                    <Link to={"/posts/" + r.id}>{r.title}</Link>
                    {r.hidden && <span className="tag"> hidden</span>}
                    <span className="why">{typeof r.why === "number" ? " match " + r.why.toFixed(2) : " matched your words"}</span>
                    {answer.mode === "blend" && <span className="why">{r.both ? ", matched by meaning and your words" : ", matched by meaning"}</span>}
                    <p className="snippet">{r.snippet}</p>
                  </li>
                ))}
              </ol>
            )}
          </>
        )}
      </div>
    </section>
  );
}
