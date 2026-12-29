import { useCallback, useEffect, useRef, useState } from "react";
import * as api from "./api";
import MovieList from "./components/MovieList.jsx";
import Recommended from "./components/Recommended.jsx";
import History from "./components/History.jsx";
import AddMovie from "./components/AddMovie.jsx";
import Login from "./components/Login.jsx";
import ChangePassword from "./components/ChangePassword.jsx";

const tabs = [["movies", "Home"], ["recommended", "Recommended"], ["history", "My history"]];

export default function App() {
  const [user, setUser] = useState(undefined); // undefined = checking, null = signed out
  const [tab, setTab] = useState("movies");
  const [toast, setToast] = useState(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const [changing, setChanging] = useState(false);
  const [version, setVersion] = useState(0); // bumped to reload movies after adding one
  const timer = useRef();

  useEffect(() => {
    api.onSignedOut(() => setUser(null));
    api.getMe().then(setUser).catch((e) => {
      setUser(null);
      if (e.message !== "Please sign in.") setError("Can't reach the movie server. Start it with “python api.py”, then reload.");
    });
  }, []);

  function signIn(next) {
    setTab("movies"); setQ(""); setAdding(false); setChanging(false); setToast(null); setError("");
    setUser(next);
  }

  async function signOut() {
    try { await api.logout(); setUser(null); }
    catch (e) { notify(e.message, true); }
  }

  const notify = useCallback((text, isError = false) => {
    clearTimeout(timer.current);
    setToast({ text, isError });
    timer.current = setTimeout(() => setToast(null), 3500);
  }, []);

  if (user === undefined) return <p className="empty page">Loading…</p>;
  if (user === null) return <>{error && <p className="empty page">{error}</p>}<Login onLogin={signIn} /></>;
  const userId = user.user_id;

  return (
    <>
      <header>
        <div className="bar">
          <span className="brand">MovieDB</span>
          <nav aria-label="Sections">
            {tabs.map(([key, label]) => (
              <button key={key} className="tab" aria-current={tab === key ? "page" : undefined} onClick={() => setTab(key)}>
                {label}
              </button>
            ))}
          </nav>
          <input type="search" className="search" aria-label="Search by title" placeholder="Search titles"
            value={q} onChange={(e) => { setQ(e.target.value); setTab("movies"); }} />
          <button className="secondary add" onClick={() => setAdding(true)}>Add movie</button>
          <span className="user">{user.user_name}</span>
          <button className="secondary add" onClick={() => setChanging(true)}>Change password</button>
          <button className="secondary add" onClick={signOut}>Sign out</button>
        </div>
      </header>

      <main>
        {error && <p className="empty">{error}</p>}
        {userId && tab === "movies" && <MovieList key={userId} userId={userId} q={q.trim()} version={version} notify={notify} />}
        {userId && tab === "recommended" && <Recommended key={userId} userId={userId} notify={notify} />}
        {userId && tab === "history" && <History key={userId} userId={userId} notify={notify} />}
      </main>
      <footer className="credit">This product uses the TMDB API but is not endorsed or certified by TMDB.</footer>

      {adding && (
        <AddMovie
          onClose={() => setAdding(false)}
          onAdded={(title) => {
            setAdding(false); setQ(""); setTab("movies"); setVersion((v) => v + 1);
            notify(`${title} added.`);
          }}
        />
      )}

      {changing && (
        <ChangePassword onClose={() => setChanging(false)}
          onDone={() => { setChanging(false); notify("Password changed."); }} />
      )}

      <div className="toast-area" role="status">
        {toast && <div className={toast.isError ? "toast error" : "toast"}>{toast.text}</div>}
      </div>
    </>
  );
}
