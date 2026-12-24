import { useNavigate } from "react-router";
import PostForm from "../components/PostForm.jsx";
import { api } from "../lib/api.js";
import { useMe } from "../lib/useMe.js";

export default function Write({ theme }) {
  const navigate = useNavigate();
  const me = useMe();
  // Signed in, your username goes in place of the made up name. From session 6 on the server uses the session.
  async function save(fields) {
    const r = await api.create(me ? { ...fields, author_name: me.username } : fields);
    if (r.status === 201) navigate("/posts/" + r.data.id);
    return r;
  }
  return (
    <section>
      <h1>Write a {theme.nouns.post}</h1>
      <PostForm theme={theme} withName={!me} onSave={save} label={"Save my " + theme.nouns.post} />
    </section>
  );
}
