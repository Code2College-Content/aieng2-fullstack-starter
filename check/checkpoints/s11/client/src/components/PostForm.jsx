import { useState } from "react";

// The form for writing or changing a post. onSave gets the fields and answers { status, data }.
export default function PostForm({ theme, initial = {}, withName = true, onSave, label = "Save" }) {
  const [title, setTitle] = useState(initial.title || "");
  const [body, setBody] = useState(initial.body || "");
  const [category, setCategory] = useState(initial.category || theme.categories[0] || "");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const fields = { title, body, category };
    if (withName) fields.author_name = name;
    const { status, data } = await onSave(fields);
    setBusy(false);
    if (status >= 400) setError((data && data.error) || "That didn't save (" + status + ").");
  }

  return (
    <form className="post-form" onSubmit={submit}>
      <label>
        Title
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} />
      </label>
      <label>
        Body
        <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={600} rows={6} />
      </label>
      {initial.category === undefined && (
        <label>
          Category
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            {theme.categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </label>
      )}
      {withName && (
        <label>
          A made up name to show
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
        </label>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      <button type="submit" disabled={busy}>{busy ? "Saving" : label}</button>
    </form>
  );
}
