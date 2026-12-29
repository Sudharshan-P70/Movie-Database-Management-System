import { useEffect, useState } from "react";
import * as api from "../api";
import Poster from "./Poster.jsx";

export default function Recommended({ userId, notify }) {
  const [rows, setRows] = useState(null);
  useEffect(() => {
    api.getRecommendations().then(setRows).catch((e) => { setRows([]); notify(e.message, true); });
  }, [userId]);

  return (
    <section className="page">
      <h1>Recommended</h1>
      <p className="lead">The highest rated movies you haven’t watched yet.</p>
      {rows === null && <p className="empty">Loading…</p>}
      {rows?.length === 0 && <p className="empty">You’ve watched every movie. Add more from the Movies tab.</p>}
      <ol className="grid ranked">
        {rows?.map((r, i) => (
          <li key={r.movie_id}>
            <span className="rank" aria-hidden="true">{i + 1}</span>
            <div>
              <Poster movie={r} />
              <h2 className="sr-only">{r.title}</h2>
              <p className="card-facts">
                <span>{r.year}, {r.language}</span>
                <span>{r.rating == null ? "Unrated" : `★ ${Number(r.rating)}`}</span>
              </p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
