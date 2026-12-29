# Movie DBMS - React app

React (Vite) front end + small Python (Flask) API that talks to the movie database.
React cannot open a database connection from the browser, so the API does it:

    Browser (React)  ->  /api/...  ->  Flask (backend/api.py)  ->  Oracle / SQLite

Tables used: Users, Movies, Ratings, Watch_History (same as the lab schema).

## 1. Start the API   (terminal 1)
    cd backend
    pip install -r requirements.txt
    python api.py

Demo mode (default): creates a local SQLite file `movie_demo.db` with the same table names.

Your Oracle database instead (set before `python api.py`):
    set ORACLE_USER=system
    set ORACLE_PASSWORD=your_password
    set ORACLE_DSN=localhost/XEPDB1
(Linux/Mac: use `export` instead of `set`.)

## 2. Start React   (terminal 2)
    cd frontend
    npm install
    npm run dev
Open http://localhost:5173  (calls to /api are proxied to port 5000).

## Optional: single server
    cd frontend && npm run build
Then `python backend/api.py` also serves the built React app at http://127.0.0.1:5000

## Sign in
Use a user name (or email) from the Users table, for example `Sudheesh`, `Arya` or `Karthik`.
The password is `1234` for everyone for now. Change `DEFAULT_PASSWORD` in `backend/db.py`
before first run to use a different starting password.

New users can choose **Create a new account** on the sign-in screen, and signed-in users can use
**Change password** in the top bar (6 characters minimum).

## Movie images
Images are stored in the database (table `Movie_Images`). The five sample movies get the
illustrations in `backend/seed_images/`. Upload your own from "Add movie" or a movie's details.

Two new tables, `Movie_Images` and `User_Logins`, are created automatically on the first request.
The lab tables are not altered. Passwords are stored as hashes in `User_Logins`.

## Posters and trailers (from TMDB)
1. Create a free account at https://www.themoviedb.org and request an API key under Settings, API.
2. Paste it into `backend/.env` as `TMDB_API_KEY=your_key` (copy `.env.example` if the file is missing).
3. `pip install -r requirements.txt`, then restart `python api.py`.

New movies get their poster automatically. Movies inserted directly in the database are picked up when the
movie list next loads. A movie's details have a "Watch trailer" button. Uploaded images are kept.
`python fetch_posters.py --all` replaces every image. TMDB requires the credit line shown in the app.

## Files
    backend/db.py   connection + helpers (Oracle or SQLite)
    backend/api.py  REST endpoints
    frontend/src/api.js, App.jsx, components/MovieList.jsx, components/AddMovie.jsx, components/Login.jsx, components/Slideshow.jsx
    backend/tmdb.py            posters and trailers
    backend/fetch_posters.py   manual poster refresh
