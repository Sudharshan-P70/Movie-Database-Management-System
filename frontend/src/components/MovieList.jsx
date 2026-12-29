import { useEffect, useState } from "react";
import * as api from "../api";
import MovieDetails from "./MovieDetails.jsx";
import Poster from "./Poster.jsx";
import Row from "./Row.jsx";
import Slideshow from "./Slideshow.jsx";

export default function MovieList({ userId, q, version, notify }) {
  const [movies, setMovies] = useState(null);
  const [mine, setMine] = useState({});       // movie_id -> my rating
  const [watched, setWatched] = useState({}); // movie_id -> true
  const [openId, setOpenId] = useState(null);

  const load = () => api.getMovies()
    .then(setMovies)
    .catch((e) => { setMovies((m) => m ?? []); notify(e.message, true); });
  useEffect(() => {
    load();
    // posters for new movies download in the background, so look once more shortly after
    const later = setTimeout(load, 8000);
    return () => clearTimeout(later);
  }, [version]);

  useEffect(() => {
    // History has titles but no ids, so match against the movie list.
    Promise.all([api.getHistory(), api.getMovies()]).then(([history, all]) => {
      const seen = {}, scores = {};
      for (const m of all) {
        const row = history.find((r) => r.title === m.title);
        if (!row) continue;
        seen[m.movie_id] = true;
        if (row.rating != null) scores[m.movie_id] = Number(row.rating);
      }
      setWatched((w) => ({ ...seen, ...w }));
      setMine((s) => ({ ...scores, ...s }));
    }).catch((e) => notify(e.message, true));
  }, [userId]);

  async function rate(movie, score) {
    try {
      await api.rateMovie(movie.movie_id, score);
      setMine((s) => ({ ...s, [movie.movie_id]: score }));
      notify(`Rated ${movie.title} ${score} out of 10.`);
      load();
    } catch (e) { notify(e.message, true); }
  }

  async function watch(movie) {
    try {
      await api.watchMovie(movie.movie_id);
      setWatched((w) => ({ ...w, [movie.movie_id]: true }));
      notify(`${movie.title} added to your history.`);
    } catch (e) { notify(e.message, true); }
  }

  async function changeImage(movie, file) {
    try {
      await api.setMovieImage(movie.movie_id, file);
      notify(`Image updated for ${movie.title}.`);
      await load();
    } catch (e) { notify(e.message, true); }
  }

  if (movies === null) return <p className="empty page">Loading movies…</p>;
  if (movies.length === 0) return <p className="empty page">No movies yet. Choose “Add movie” to add the first one.</p>;

  const card = (m) => (
    <li key={m.movie_id}>
      <button className="card" onClick={() => setOpenId(m.movie_id)} aria-label={`${m.title}, show details`}>
        <Poster movie={m} />
        <span className="card-facts">
          <span>{m.avg_rating == null ? "Not rated" : `★ ${Number(m.avg_rating).toFixed(1)}`}</span>
          <span>{watched[m.movie_id] ? "✓ Watched" : m.year}</span>
        </span>
      </button>
    </li>
  );

  const rated = movies.filter((m) => m.avg_rating != null).sort((a, b) => b.avg_rating - a.avg_rating || b.votes - a.votes);
  // top rated first, then the rest, up to five slides
  const slides = [...rated, ...movies.filter((m) => m.avg_rating == null)].slice(0, 5);
  const languages = [...new Set(movies.map((m) => m.language))]
    .sort((a, b) => movies.filter((m) => m.language === b).length - movies.filter((m) => m.language === a).length);
  const rows = [
    ["Top rated", rated],
    ["Not watched yet", movies.filter((m) => !watched[m.movie_id])],
    ["Watch again", movies.filter((m) => watched[m.movie_id])],
    ...languages.map((l) => [`${l} movies`, movies.filter((m) => m.language === l)]),
    ["All movies", movies],
  ].filter(([, list]) => list.length);

  const found = movies.filter((m) => m.title.toLowerCase().includes(q.toLowerCase()));
  const open = movies.find((m) => m.movie_id === openId);

  return (
    <>
      {q ? (
        <div className="page">
          <h1>Results for “{q}”</h1>
          {found.length === 0 && <p className="empty">No title matches. Try fewer letters.</p>}
          <ul className="grid">{found.map(card)}</ul>
        </div>
      ) : (
        <>
          <Slideshow movies={slides} watched={watched} onWatch={watch} onOpen={setOpenId} stopped={openId !== null} />
          <div className="rows-area">
            {rows.map(([title, list]) => <Row key={title} title={title}>{list.map(card)}</Row>)}
          </div>
        </>
      )}

      {open && (
        <MovieDetails movie={open} mine={mine[open.movie_id]} watched={watched[open.movie_id]}
          onRate={(n) => rate(open, n)} onWatch={() => watch(open)} onClose={() => setOpenId(null)}
          onImage={(file) => changeImage(open, file)} />
      )}
    </>
  );
}
