import { Link, useNavigate } from "react-router";
import { useMe, refreshMe } from "../lib/useMe.js";
import { api } from "../lib/api.js";

export default function Header({ theme }) {
  const me = useMe();
  const navigate = useNavigate();
  async function signOut() {
    await api.signOut();
    await refreshMe();
    navigate("/");
  }
  return (
    <header className="header">
      <div className="brand">
        <Link to="/" className="name">{theme.name}</Link>
        <p className="tagline">{theme.tagline}</p>
      </div>
      <nav className="nav">
        <Link to="/">Home</Link>
        <Link to="/search">Search</Link>
        <Link to="/write">Write</Link>
        {me ? (
          <>
            <span className="who" data-check="me">{me.username}{me.role === "organizer" ? " (" + theme.nouns.organizer + ")" : ""}</span>
            <button type="button" className="link" onClick={signOut}>Sign out</button>
          </>
        ) : (
          <>
            <Link to="/signin">Sign in</Link>
            <Link to="/signup">Sign up</Link>
          </>
        )}
      </nav>
    </header>
  );
}
