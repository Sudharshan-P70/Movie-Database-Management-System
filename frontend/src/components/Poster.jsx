// Shows the image stored in the database. A movie without one gets a red typographic poster.
const inks = [["#e50914", "#4a0207"], ["#a30d2d", "#2b0410"], ["#d2391b", "#431007"],
              ["#8c0f12", "#1f0303"], ["#c4124f", "#3a0418"], ["#b3200f", "#2e0a04"]];

export default function Poster({ movie, wide = false }) {
  const longest = Math.max(...movie.title.split(/\s+/).map((w) => w.length));
  const [from, to] = inks[movie.movie_id % inks.length];
  return (
    <span className={wide ? "poster wide-poster" : "poster"} aria-hidden="true"
      style={{ "--from": from, "--to": to, "--letters": Math.max(longest, 5) }}>
      {movie.image && <img src={movie.image} alt="" />}
      <span className="poster-title">{movie.title}</span>
    </span>
  );
}
