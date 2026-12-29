import { useEffect, useState } from "react";
import * as api from "../api";

// Timestamps arrive as "YYYY-MM-DD HH:MM:SS".
function when(value) {
  const date = new Date(String(value).replace(" ", "T"));
  return isNaN(date) ? value : date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

export default function History({ userId, notify }) {
  const [rows, setRows] = useState(null);
  useEffect(() => {
    api.getHistory().then(setRows).catch((e) => { setRows([]); notify(e.message, true); });
  }, [userId]);

  return (
    <section className="page narrow">
      <h1>My history</h1>
      {rows === null && <p className="empty">Loading…</p>}
      {rows?.length === 0 && <p className="empty">Nothing watched yet. Mark a movie as watched and it shows up here.</p>}
      <ul className="rows">
        {rows?.map((r, i) => (
          <li key={i}>
            <div><h2>{r.title}</h2><p className="facts">Watched {when(r.watched_at)}</p></div>
            <span className="value">{r.rating == null ? <small>Not rated</small> : <>{Number(r.rating)}<small> / 10</small></>}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
