import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import PostForm from "../components/PostForm.jsx";
import { api } from "../lib/api.js";
import { useMe } from "../lib/useMe.js";

export default function Post({ theme }) {
  const { id } = useParams();
  const me = useMe();
  const navigate = useNavigate();
  const [post, setPost] = useState(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    api.post(id).then(({ status, data }) => (status === 200 ? setPost(data) : setError((data && data.error) || "Not found.")));
  }, [id, me]);

  if (error) return <p className="error" role="alert">{error}</p>;
  if (!post) return <p className="loading">Loading</p>;

  async function change(fields) {
    const r = await api.change(post.id, { title: fields.title, body: fields.body });
    if (r.status === 200) {
      setPost(r.data);
      setEditing(false);
    }
    return r;
  }
  async function remove() {
    const r = await api.remove(post.id);
    if (r.status === 204) navigate("/");
    else setError((r.data && r.data.error) || "That didn't work (" + r.status + ").");
  }
  async function hide() {
    const r = await api.hide(post.id);
    if (r.status === 200) setPost({ ...post, status: "hidden" });
    else setError((r.data && r.data.error) || "That didn't work (" + r.status + ").");
  }

  return (
    <article className="post">
      <p className="category">{post.category}{post.tag ? " · " + post.tag : ""}{post.status !== "shown" ? " · hidden" : ""}</p>
      <h1>{post.title}</h1>
      {editing ? (
        <PostForm theme={theme} initial={post} withName={false} onSave={change} label="Save changes" />
      ) : (
        <p className="body">{post.body}</p>
      )}
      <p className="meta">{post.helped} {theme.nouns.number} · by {post.author || "someone"}</p>
      {me && !editing && (
        <div className="actions">
          <button type="button" onClick={() => setEditing(true)}>Edit</button>
          <button type="button" onClick={remove}>Remove</button>
          {me.role === "organizer" && post.status === "shown" && <button type="button" onClick={hide}>Hide</button>}
        </div>
      )}
    </article>
  );
}
