import { Routes, Route } from "react-router";
import Header from "./components/Header.jsx";
import Home from "./pages/Home.jsx";
import Post from "./pages/Post.jsx";
import Write from "./pages/Write.jsx";
import SignUp from "./pages/SignUp.jsx";
import SignIn from "./pages/SignIn.jsx";
import Search from "./pages/Search.jsx";
import DevStrip from "./dev/DevStrip.jsx";
import { useEffect } from "react";
import { useTheme } from "./lib/theme.js";

export default function App() {
  const theme = useTheme();
  useEffect(() => {
    if (!theme || !theme.colors) return;
    const dark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.style.setProperty("--accent", dark ? theme.colors.accent_dark : theme.colors.accent);
    document.documentElement.style.setProperty("--accent-soft", dark ? theme.colors.soft_dark : theme.colors.soft);
    document.title = theme.name;
  }, [theme]);
  return (
    <div className="app">
      <Header theme={theme} />
      <main>
        <Routes>
          <Route path="/" element={<Home theme={theme} />} />
          <Route path="/posts/:id" element={<Post theme={theme} />} />
          <Route path="/write" element={<Write theme={theme} />} />
          <Route path="/signup" element={<SignUp />} />
          <Route path="/signin" element={<SignIn />} />
          <Route path="/search" element={<Search theme={theme} />} />
        </Routes>
      </main>
      <DevStrip />
    </div>
  );
}
