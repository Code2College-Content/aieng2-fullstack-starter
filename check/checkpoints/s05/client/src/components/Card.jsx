import { Link } from "react-router";

// One post on the home page.
export default function Card({ post, theme }) {
  const short = post.body.length > 140 ? post.body.slice(0, 137).trimEnd() + "..." : post.body;
  return (
    <article className="card" data-id={post.id}>
      <p className="category">{post.category}{post.tag ? " · " + post.tag : ""}</p>
      <h2><Link to={"/posts/" + post.id}>{post.title}</Link></h2>
      <p className="body">{short}</p>
      <p className="meta">
        {post.helped} {theme.nouns.number} · by {post.author || "someone"}
      </p>
    </article>
  );
}
