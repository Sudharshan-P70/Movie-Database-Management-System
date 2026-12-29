"""JSON API for the React front end.  Run:  python api.py   (http://127.0.0.1:5000)"""
import datetime
import os
import re
import secrets

from flask import Flask, Response, jsonify, request, send_from_directory, session
from werkzeug.security import check_password_hash, generate_password_hash

import tmdb
from db import close_conn, db_date, db_now, ensure_extras, execute, next_id, query, save_image, text

DIST = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "frontend", "dist")
app = Flask(__name__, static_folder=None)
app.teardown_appcontext(close_conn)


def secret_key():
    """Signs the login cookie. Kept in a file so restarting the server does not log everyone out."""
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".secret_key")
    if not os.path.exists(path):
        with open(path, "w") as f:
            f.write(secrets.token_hex(32))
    with open(path) as f:
        return f.read()


app.config.update(SECRET_KEY=secret_key(), SESSION_COOKIE_SAMESITE="Lax",
                  MAX_CONTENT_LENGTH=3 * 1024 * 1024)
ready = False


@app.before_request
def check_login():
    global ready
    if not request.path.startswith("/api/"):
        return None
    if not ready:
        ensure_extras()
        ready = True
    if request.path not in ("/api/login", "/api/register") and "user_id" not in session:
        return bad("Please sign in.", 401)


@app.errorhandler(413)
def too_large(_):
    return bad("The image must be smaller than 3 MB.", 413)


def read_image(file):
    """Return (mime, bytes) for a JPEG, PNG or WebP upload. Checks the content, not the file name."""
    data = file.read()
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg", data
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png", data
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp", data
    raise ValueError("not an image")


def add_image_urls(rows):
    stamps = {r["movie_id"]: r["updated_at"] for r in query("SELECT movie_id, updated_at FROM Movie_Images")}
    for r in rows:
        v = stamps.get(r["movie_id"])
        r["image"] = None if v is None else f"/api/movies/{r['movie_id']}/image?v={v}"


def bad(msg, code=400):
    return jsonify(error=msg), code


@app.post("/api/login")
def login():
    d = request.get_json(force=True)
    name = str(d.get("username", "")).strip().lower()
    password = str(d.get("password", ""))
    rows = query("""SELECT u.user_id, u.user_name, l.password_hash
                    FROM Users u JOIN User_Logins l ON l.user_id = u.user_id
                    WHERE LOWER(u.user_name) = :n OR LOWER(u.email) = :n""", n=name)
    for r in rows:
        if check_password_hash(r["password_hash"], password):
            session.clear()
            session["user_id"] = int(r["user_id"])
            return jsonify(user_id=r["user_id"], user_name=r["user_name"])
    return bad("Wrong username or password.", 401)


MIN_PASSWORD = 6


@app.post("/api/register")
def register():
    d = request.get_json(force=True)
    name = str(d.get("username", "")).strip()
    email = str(d.get("email", "")).strip().lower()
    password = str(d.get("password", ""))
    if not re.fullmatch(r"[A-Za-z0-9_. -]{3,50}", name):
        return bad("Username must be 3 to 50 letters, numbers, spaces, dots or underscores.")
    if len(email) > 50 or not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        return bad("Enter a valid email address (up to 50 characters).")
    if len(password) < MIN_PASSWORD:
        return bad(f"Password must be at least {MIN_PASSWORD} characters.")
    if query("""SELECT user_id FROM Users
                WHERE LOWER(user_name) IN (:n, :e) OR LOWER(email) IN (:n, :e)""", n=name.lower(), e=email):
        return bad("That username or email is already taken.", 409)
    user_id = int(next_id("Users", "user_id"))
    # the lab column Users.password gets a placeholder; only the hash is stored
    execute("""INSERT INTO Users (user_id, user_name, email, password, date_joined)
               VALUES (:i, :n, :e, 'x', :d)""", i=user_id, n=name, e=email, d=db_date(datetime.date.today()))
    execute("INSERT INTO User_Logins (user_id, password_hash) VALUES (:i, :h)",
            i=user_id, h=generate_password_hash(password, method="pbkdf2:sha256"))
    session.clear()
    session["user_id"] = user_id
    return jsonify(user_id=user_id, user_name=name), 201


@app.post("/api/password")
def change_password():
    d = request.get_json(force=True)
    current, new = str(d.get("current", "")), str(d.get("new", ""))
    rows = query("SELECT password_hash FROM User_Logins WHERE user_id = :u", u=session["user_id"])
    if not rows or not check_password_hash(rows[0]["password_hash"], current):
        return bad("Current password is wrong.")
    if len(new) < MIN_PASSWORD:
        return bad(f"New password must be at least {MIN_PASSWORD} characters.")
    execute("UPDATE User_Logins SET password_hash = :h WHERE user_id = :u",
            h=generate_password_hash(new, method="pbkdf2:sha256"), u=session["user_id"])
    return jsonify(ok=True)


@app.post("/api/logout")
def logout():
    session.clear()
    return jsonify(ok=True)


@app.get("/api/me")
def me():
    rows = query("SELECT user_id, user_name FROM Users WHERE user_id = :u", u=session["user_id"])
    if not rows:
        session.clear()
        return bad("Please sign in.", 401)
    return jsonify(rows[0])


@app.get("/api/movies/<int:movie_id>/image")
def movie_image(movie_id):
    rows = query("SELECT mime_type, image FROM Movie_Images WHERE movie_id = :i", i=movie_id)
    if not rows:
        return bad("No image.", 404)
    res = Response(bytes(rows[0]["image"]), mimetype=rows[0]["mime_type"])
    res.headers["Cache-Control"] = "private, max-age=86400"
    res.headers["X-Content-Type-Options"] = "nosniff"
    return res


@app.post("/api/movies/<int:movie_id>/image")
def upload_image(movie_id):
    if not query("SELECT movie_id FROM Movies WHERE movie_id = :i", i=movie_id):
        return bad("Movie not found.", 404)
    try:
        mime, data = read_image(request.files["image"])
    except (KeyError, ValueError):
        return bad("Choose a JPEG, PNG or WebP image.")
    save_image(movie_id, mime, data)
    return jsonify(ok=True)


@app.get("/api/movies")
def movies():
    q = request.args.get("q", "").strip().lower()
    rows = query("""
        SELECT m.movie_id, m.title, m.release_date, m.duration, m.language, m.country,
               ROUND(AVG(r.rating), 1) AS avg_rating, COUNT(r.rating_id) AS votes
        FROM Movies m LEFT JOIN Ratings r ON r.movie_id = m.movie_id
        WHERE LOWER(m.title) LIKE :q
        GROUP BY m.movie_id, m.title, m.release_date, m.duration, m.language, m.country
        ORDER BY m.title""", q=f"%{q}%")
    # read separately because Oracle cannot GROUP BY a CLOB column
    about = {d["movie_id"]: d["description"] for d in query("SELECT movie_id, description FROM Movies")}
    for r in rows:
        r["year"] = text(r.pop("release_date"))[:4]
        r["description"] = text(about.get(r["movie_id"])) or ""
    add_image_urls(rows)
    tmdb.sync_in_background(app)
    return jsonify(rows)


@app.post("/api/movies")
def add_movie():
    d = request.form
    image = None
    file = request.files.get("image")
    if file and file.filename:
        try:
            image = read_image(file)
        except ValueError:
            return bad("Choose a JPEG, PNG or WebP image.")
    try:
        release = datetime.date.fromisoformat(d["release_date"])
        movie_id = next_id("Movies", "movie_id")
        execute("""INSERT INTO Movies (movie_id, title, release_date, duration, language, country, description, rating)
                   VALUES (:i, :t, :d, :dur, :l, :c, :about, NULL)""",
                i=movie_id, t=d["title"].strip(), d=db_date(release),
                dur=int(d["duration"]), l=d["language"].strip(), c=d["country"].strip(),
                about=d.get("description", "").strip())
    except (KeyError, ValueError):
        return bad("Please fill in all fields with valid values.")
    if image:
        save_image(movie_id, *image)
    elif tmdb.key():
        try:
            tmdb.fetch_poster(movie_id, d["title"].strip(), release.year)
        except (OSError, ValueError, KeyError) as e:  # the movie is saved; the background sync retries
            app.logger.warning("Poster fetch failed: %s", e)
    return jsonify(ok=True), 201


@app.get("/api/movies/<int:movie_id>/trailer")
def trailer(movie_id):
    rows = query("SELECT title, release_date FROM Movies WHERE movie_id = :i", i=movie_id)
    if not rows:
        return bad("Movie not found.", 404)
    if not tmdb.key():
        return bad("Add TMDB_API_KEY to backend/.env and restart the server.", 503)
    try:
        video = tmdb.find_trailer(rows[0]["title"], (text(rows[0]["release_date"]) or "")[:4])
    except (OSError, ValueError, KeyError) as e:
        app.logger.warning("Trailer lookup failed: %s", e)
        return bad("Could not reach TMDB. Check the key and your connection.", 502)
    if not video:
        return bad("No trailer found for this movie.", 404)
    return jsonify(youtube_id=video)


@app.post("/api/movies/<int:movie_id>/rate")
def rate(movie_id):
    d = request.get_json(force=True)
    try:
        uid, score = session["user_id"], int(d["rating"])
    except (KeyError, ValueError):
        return bad("rating is required.")
    if not 1 <= score <= 10:
        return bad("Rating must be between 1 and 10.")
    found = query("SELECT rating_id FROM Ratings WHERE user_id = :u AND movie_id = :m", u=uid, m=movie_id)
    if found:
        execute("UPDATE Ratings SET rating = :r, rated_at = :t WHERE rating_id = :i",
                r=score, t=db_now(), i=found[0]["rating_id"])
    else:
        execute("INSERT INTO Ratings (rating_id, user_id, movie_id, rating, rated_at) VALUES (:i, :u, :m, :r, :t)",
                i=next_id("Ratings", "rating_id"), u=uid, m=movie_id, r=score, t=db_now())
    return jsonify(ok=True)


@app.post("/api/movies/<int:movie_id>/watch")
def watch(movie_id):
    execute("INSERT INTO Watch_History (history_id, user_id, movie_id, watched_at) VALUES (:i, :u, :m, :t)",
            i=next_id("Watch_History", "history_id"), u=session["user_id"], m=movie_id, t=db_now())
    return jsonify(ok=True)


@app.get("/api/history")
def history():
    uid = session["user_id"]
    rows = query("""SELECT m.title, w.watched_at, r.rating
                    FROM Watch_History w JOIN Movies m ON m.movie_id = w.movie_id
                    LEFT JOIN Ratings r ON r.user_id = w.user_id AND r.movie_id = w.movie_id
                    WHERE w.user_id = :u ORDER BY w.watched_at DESC""", u=uid)
    for r in rows:
        r["watched_at"] = text(r["watched_at"])
    return jsonify(rows)


@app.get("/api/recommendations")
def recommendations():
    uid = session["user_id"]
    rows = query("""SELECT m.movie_id, m.title, m.release_date, m.language, m.rating
                    FROM Movies m
                    WHERE m.movie_id NOT IN (SELECT movie_id FROM Watch_History WHERE user_id = :u)
                    ORDER BY COALESCE(m.rating, 0) DESC, m.movie_id""", u=uid)[:5]
    for r in rows:
        r["year"] = text(r.pop("release_date"))[:4]
    add_image_urls(rows)
    return jsonify(rows)


# serve the built React app (after `npm run build`) from the same server
@app.get("/", defaults={"path": ""})
@app.get("/<path:path>")
def frontend(path):
    if path and os.path.exists(os.path.join(DIST, path)):
        return send_from_directory(DIST, path)
    if os.path.exists(os.path.join(DIST, "index.html")):
        return send_from_directory(DIST, "index.html")
    return "React app not built yet. Run: cd frontend && npm install && npm run dev", 200


if __name__ == "__main__":
    app.run(debug=True, port=5000)
