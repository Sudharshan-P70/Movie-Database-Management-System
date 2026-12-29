import { useEffect, useState } from "react";

const DELAY = 5000;

// Auto-playing carousel of featured movies.
// It waits while the pointer or keyboard focus is on it, and while a movie's details are open.
export default function Slideshow({ movies, watched, onWatch, onOpen, stopped }) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const count = movies.length;
  const current = index % count;
  const go = (n) => setIndex((n + count) % count);

  useEffect(() => {
    if (!playing || hover || focus || stopped || count < 2) return;
    const timer = setTimeout(() => go(current + 1), DELAY);
    return () => clearTimeout(timer);
  }, [current, playing, hover, focus, stopped, count]);

  return (
    <section className="slideshow" aria-roledescription="carousel" aria-label="Featured movies"
      onPointerEnter={(e) => e.pointerType === "mouse" && setHover(true)} onPointerLeave={() => setHover(false)}
      onFocus={(e) => e.target.matches(":focus-visible") && setFocus(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setFocus(false)}>
      <div className="track" style={{ transform: `translateX(-${current * 100}%)` }}>
        {movies.map((m, i) => (
          <div key={m.movie_id} className="hero slide" inert={i === current ? undefined : ""}
            role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${count}`}>
            {m.image && <><img className="hero-blur" src={m.image} alt="" /><img className="hero-art" src={m.image} alt="" /></>}
            <div className="hero-text">
              <h1>{m.title}</h1>
              <p className="meta">
                {m.avg_rating != null && <strong>★ {Number(m.avg_rating).toFixed(1)}</strong>}
                <span>{m.year}</span><span>{m.language}</span><span>{m.duration} min</span>
              </p>
              <p className="about">{m.description}</p>
              <div className="actions">
                <button className="light" onClick={() => onWatch(m)}>
                  {watched[m.movie_id] ? "Log another watch" : "Mark as watched"}
                </button>
                <button className="secondary" onClick={() => onOpen(m.movie_id)}>More info</button>
              </div>
            </div>
          </div>
        ))}
      </div>
      {count > 1 && (
        <div className="controls">
          <button aria-label="Previous slide" onClick={() => go(current - 1)}>‹</button>
          {movies.map((m, i) => (
            <button key={m.movie_id} className="dot" aria-label={`Show ${m.title}`} aria-current={i === current || undefined} onClick={() => go(i)} />
          ))}
          <button aria-label="Next slide" onClick={() => go(current + 1)}>›</button>
          <button className="play" onClick={() => setPlaying(!playing)}>{playing ? "Pause" : "Play"}</button>
        </div>
      )}
    </section>
  );
}
