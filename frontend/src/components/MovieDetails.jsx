import { useEffect, useRef, useState } from "react";
import { getTrailer } from "../api";
import Poster from "./Poster.jsx";

const scale = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export default function MovieDetails({ movie, mine, watched, onRate, onWatch, onClose, onImage }) {
  const dialog = useRef();
  const [video, setVideo] = useState(null);
  const [trailerNote, setTrailerNote] = useState("");

  async function playTrailer() {
    setTrailerNote("Finding trailer…");
    try {
      setVideo((await getTrailer(movie.movie_id)).youtube_id);
      setTrailerNote("");
    } catch (e) { setTrailerNote(e.message); }
  }
  useEffect(() => { if (!dialog.current.open) dialog.current.showModal(); }, []);

  return (
    <dialog ref={dialog} className="details" onClose={onClose} aria-labelledby="details-title"
      onClick={(e) => e.target === dialog.current && onClose()}>
      <button className="close" aria-label="Close" onClick={onClose}>×</button>
      {video ? (
        <iframe className="trailer" title={`${movie.title} trailer`} allowFullScreen
          src={`https://www.youtube-nocookie.com/embed/${video}?autoplay=1`}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          referrerPolicy="strict-origin-when-cross-origin" />
      ) : <Poster movie={movie} wide />}
      <div className="details-body">
        <h2 id="details-title" className="sr-only">{movie.title}</h2>
        <p className="meta">
          <span>{movie.year}</span><span>{movie.language}</span><span>{movie.country}</span><span>{movie.duration} min</span>
        </p>
        {movie.description && <p>{movie.description}</p>}
        <p className="muted">
          {movie.avg_rating == null ? "No ratings yet" : `★ ${Number(movie.avg_rating).toFixed(1)} out of 10 from ${movie.votes} ${movie.votes === 1 ? "rating" : "ratings"}`}
        </p>
        <fieldset className="rate">
          <legend>{mine ? `Your rating: ${mine}` : "Rate this movie"}</legend>
          <div>
            {scale.map((n) => (
              <button key={n} className={n <= (mine ?? 0) ? "on" : ""} aria-pressed={mine === n}
                aria-label={`Rate ${n} out of 10`} onClick={() => onRate(n)}>{n}</button>
            ))}
          </div>
        </fieldset>
        {!video && <button className="secondary" onClick={playTrailer}>▶ Watch trailer</button>}
        {trailerNote && <span className="muted" role="status">{trailerNote}</span>}
        <button className="primary" onClick={onWatch}>{watched ? "Log another watch" : "Mark as watched"}</button>
        {/* shown here because the page toast sits behind the dialog */}
        {watched && <span className="seen" role="status">✓ Watched</span>}
        <label className="change-image">{movie.image ? "Change image" : "Add image"} (JPEG, PNG or WebP, under 3 MB)
          <input type="file" accept="image/jpeg,image/png,image/webp"
            onChange={(e) => { const file = e.target.files[0]; if (file) onImage(file); e.target.value = ""; }} />
        </label>
      </div>
    </dialog>
  );
}
