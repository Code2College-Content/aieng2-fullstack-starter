import { useState } from "react";
import { useNavigate } from "react-router";
import { api } from "../lib/api.js";
import { refreshMe } from "../lib/useMe.js";

export default function SignIn() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    const { status, data } = await api.signIn(username, password);
    if (status === 200) {
      await refreshMe();
      navigate("/");
    } else {
      setError((data && data.error) || "That didn't work (" + status + ").");
    }
  }
  return (
    <section>
      <h1>Sign in</h1>
      <form className="auth-form" onSubmit={submit}>
        <label>
          Username
          <input name="username" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" />
        </label>
        <label>
          Practice password
          <input name="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit">Sign in</button>
      </form>
    </section>
  );
}
