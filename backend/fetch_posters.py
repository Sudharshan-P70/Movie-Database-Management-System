"""Manual poster refresh. The app already fetches posters for new movies by itself.

    python fetch_posters.py          fill movies with no image or only a sample illustration
    python fetch_posters.py --all    replace every image, including ones you uploaded
"""
import sys

import tmdb
from api import app
from db import ensure_extras, query, text


def main():
    if not tmdb.key():
        sys.exit("Put TMDB_API_KEY in backend/.env first.")
    with app.app_context():
        ensure_extras()
        for m in query("SELECT movie_id, title, release_date FROM Movies ORDER BY movie_id"):
            try:
                result = tmdb.fetch_poster(m["movie_id"], m["title"], (text(m["release_date"]) or "")[:4],
                                           "--all" in sys.argv)
                print(f"{result:8} {m['title']}")
            except (OSError, ValueError, KeyError) as e:
                print(f"failed   {m['title']} ({e})")


if __name__ == "__main__":
    main()
