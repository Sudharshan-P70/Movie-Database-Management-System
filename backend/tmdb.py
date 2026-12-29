"""Posters and trailers from TMDB. The key is read from backend/.env (TMDB_API_KEY)."""
import json
import os
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

from db import SEED_IMAGES, query, save_image, text

API = "https://api.themoviedb.org/3"
IMAGES = "https://image.tmdb.org/t/p/w500"
RETRY_AFTER = 300  # seconds to wait after a network or key error

_done = set()      # (id, title, year) already handled since the server started
_lock = threading.Lock()
_next_try = 0


def key():
    return os.environ.get("TMDB_API_KEY", "").strip()


def get(url, headers=None):
    req = urllib.request.Request(url, headers=headers or {})
    with urllib.request.urlopen(req, timeout=10) as res:
        return res.read()


def call(path, **params):
    headers = {}
    if len(key()) > 40:   # the long "Read Access Token"
        headers["Authorization"] = "Bearer " + key()
    else:                 # the short "API Key"
        params["api_key"] = key()
    return json.loads(get(f"{API}{path}?{urllib.parse.urlencode(params)}", headers))


def find_movie(title, year):
    """Only an exact title counts, so a similarly named film is never used by mistake."""
    params = {"query": title}
    if year:
        params["primary_release_year"] = year
    wanted = title.strip().lower()
    for r in call("/search/movie", **params)["results"]:
        if wanted in {r.get("title", "").lower(), r.get("original_title", "").lower()}:
            return r
    return None


def find_trailer(title, year):
    """Return a YouTube video id, or None. Prefers official trailers."""
    movie = find_movie(title, year)
    if not movie:
        return None
    langs = f"{movie.get('original_language', 'en')},en,null"
    videos = call(f"/movie/{movie['id']}/videos", include_video_language=langs)["results"]
    videos = [v for v in videos if v.get("site") == "YouTube" and v.get("type") in ("Trailer", "Teaser")]
    videos.sort(key=lambda v: (v["type"] != "Trailer", not v.get("official")))
    return videos[0]["key"] if videos else None


def sample_images():
    found = set()
    if os.path.isdir(SEED_IMAGES):
        for name in os.listdir(SEED_IMAGES):
            with open(os.path.join(SEED_IMAGES, name), "rb") as f:
                found.add(f.read())
    return found


def replaceable(movie_id):
    """True if the movie has no image, or only a sample illustration."""
    rows = query("SELECT image FROM Movie_Images WHERE movie_id = :i", i=movie_id)
    return not rows or bytes(rows[0]["image"]) in sample_images()


def fetch_poster(movie_id, title, year, replace_all=False):
    """Save the TMDB poster. Returns "saved", "kept" or "missing"; raises on network errors."""
    if not replace_all and not replaceable(movie_id):
        return "kept"
    movie = find_movie(title, year)
    if not movie or not movie.get("poster_path"):
        return "missing"
    data = get(IMAGES + movie["poster_path"])
    if not data.startswith(b"\xff\xd8\xff"):
        return "missing"
    # check again: an image may have been uploaded while we were downloading
    if not replace_all and not replaceable(movie_id):
        return "kept"
    save_image(movie_id, "image/jpeg", data)
    return "saved"


def sync_in_background(app):
    """Fetch posters for any new movie, including rows inserted directly in the database."""
    if not key() or time.time() < _next_try or not _lock.acquire(blocking=False):
        return

    def work():
        global _next_try
        try:
            with app.app_context():
                for m in query("SELECT movie_id, title, release_date FROM Movies"):
                    year = (text(m["release_date"]) or "")[:4]
                    item = (m["movie_id"], m["title"], year)
                    if item not in _done:
                        fetch_poster(*item)
                        _done.add(item)
        except (OSError, ValueError, KeyError) as e:
            _next_try = time.time() + RETRY_AFTER
            app.logger.warning("Poster fetch failed, will retry later: %s", e)
        finally:
            _lock.release()

    threading.Thread(target=work, daemon=True).start()
