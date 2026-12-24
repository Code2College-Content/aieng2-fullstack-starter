import { useState } from "react";
import { useNavigate } from "react-router";
import { api } from "../lib/api.js";
import { refreshMe } from "../lib/useMe.js";

export default function SignUp() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState({});

  async function submit(event) {
    event.preventDefault();
    const { status, data } = await api.signUp(username, password);
    if (status === 201) {
      await refreshMe();
      navigate("/");
    } else {
      setProblem({ field: (data && data.field) || "form", error: (data && data.error) || "That didn't work (" + status + ")." });
    }
  }
  const note = (field) => problem.field === field && <p className="error field-error" role="alert">{problem.error}</p>;

  return (
    <section>
      <h1>Sign up</h1>
      <p className="warning">Never type a password here that you use anywhere else. Make up a practice password.</p>
      <form className="auth-form" onSubmit={submit}>
        <label>
          A made up username
          <input name="username" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="off" />
        </label>
        {note("username")}
        <label>
          A practice password (8 or more characters)
          <input name="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
        </label>
        {note("password")}
        {note("form")}
        <button type="submit">Sign up</button>
      </form>
    </section>
  );
}
