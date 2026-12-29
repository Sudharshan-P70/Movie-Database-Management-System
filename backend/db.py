"""Database layer: Oracle (lab database) or a local SQLite demo with the same tables."""
import datetime
import os
import sqlite3
import time

from dotenv import load_dotenv
from flask import g
from werkzeug.security import generate_password_hash

load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env"))

USE_ORACLE = bool(os.environ.get("ORACLE_DSN"))
HERE = os.path.dirname(os.path.abspath(__file__))
SQLITE_FILE = os.path.join(HERE, "movie_demo.db")
SEED_IMAGES = os.path.join(HERE, "seed_images")
DEFAULT_PASSWORD = "1234"  # temporary: every user starts with this


def create_demo_db():
    con = sqlite3.connect(SQLITE_FILE)
    con.executescript("""
    CREATE TABLE Users (user_id numeric primary key, user_name varchar2(50), email varchar2(50),
                        password varchar2(50), date_joined date, dob date);
    CREATE TABLE Movies (movie_id numeric primary key, title varchar2(50), release_date date, duration numeric,
                         language varchar2(50), country varchar2(50), description clob, rating decimal);
    CREATE TABLE Genres (genre_id numeric primary key, genre_name varchar2(50), description clob);
    CREATE TABLE Actors (actor_id numeric primary key, actor_name varchar2(100), dob date, nationality varchar2(50));
    CREATE TABLE Ratings (rating_id numeric primary key, user_id numeric, movie_id numeric, rating decimal,
                          rated_at timestamp, FOREIGN KEY (user_id) REFERENCES Users(user_id));
    CREATE TABLE Watch_History (history_id numeric primary key, user_id numeric, movie_id numeric, watched_at timestamp,
                          FOREIGN KEY (user_id) REFERENCES Users(user_id), FOREIGN KEY (movie_id) REFERENCES Movies(movie_id));
    INSERT INTO Users VALUES (1,'Sudheesh','sudheesh@gmail.com','x','2026-01-01','2002-04-26');
    INSERT INTO Users VALUES (2,'Arya','arya@gmail.com','x','2026-01-06','2002-04-18');
    INSERT INTO Users VALUES (3,'Karthik','karthik@gmail.com','x','2026-02-01','2001-08-15');
    INSERT INTO Movies VALUES (101,'Enthiran','2010-08-06',168,'Tamil','India','A scientist creates a humanoid robot.',9);
    INSERT INTO Movies VALUES (102,'Vikram','2022-06-03',174,'Tamil','India','A secret agent investigates a drug syndicate.',8);
    INSERT INTO Movies VALUES (103,'Jailer','2023-08-10',168,'Tamil','India','A retired jailer fights a smuggling gang.',8);
    INSERT INTO Movies VALUES (104,'Kaithi','2019-10-25',145,'Tamil','India','A prisoner helps police survive one night.',8);
    INSERT INTO Movies VALUES (105,'Inception','2010-07-16',148,'English','USA','A thief enters dreams to plant an idea.',9);
    INSERT INTO Genres VALUES (1,'Comedy','Light-hearted and humorous films');
    INSERT INTO Genres VALUES (2,'Action','High energy and stunts');
    INSERT INTO Actors VALUES (1,'Rajinikanth',NULL,'Indian');
    INSERT INTO Actors VALUES (2,'Kamalhaasan',NULL,'Indian');
    INSERT INTO Ratings VALUES (1,1,101,10,'2026-01-10 10:30:00');
    INSERT INTO Ratings VALUES (2,1,102,9,'2026-01-12 18:45:00');
    INSERT INTO Ratings VALUES (3,2,101,8,'2026-01-15 14:20:00');
    INSERT INTO Watch_History VALUES (1,1,101,'2026-01-10 10:30:00');
    INSERT INTO Watch_History VALUES (2,1,102,'2026-01-12 18:00:00');
    INSERT INTO Watch_History VALUES (3,2,101,'2026-01-11 13:00:00');
    """)
    con.commit()
    con.close()


def get_conn():
    if "conn" not in g:
        if USE_ORACLE:
            import oracledb
            oracledb.defaults.fetch_lobs = False
            g.conn = oracledb.connect(user=os.environ["ORACLE_USER"],
                                      password=os.environ["ORACLE_PASSWORD"],
                                      dsn=os.environ["ORACLE_DSN"])
        else:
            if not os.path.exists(SQLITE_FILE):
                create_demo_db()
            g.conn = sqlite3.connect(SQLITE_FILE)
    return g.conn


def close_conn(exc=None):
    conn = g.pop("conn", None)
    if conn is not None:
        conn.close()


def query(sql, **params):
    cur = get_conn().cursor()
    cur.execute(sql, params)
    cols = [d[0].lower() for d in cur.description]
    rows = [dict(zip(cols, r)) for r in cur.fetchall()]
    cur.close()
    return rows


def execute(sql, **params):
    conn = get_conn()
    cur = conn.cursor()
    cur.execute(sql, params)
    cur.close()
    conn.commit()


def ensure_extras():
    """Create the image and login tables if missing, then fill any gaps.
    The lab tables are not altered, so this is safe on an existing database."""
    if USE_ORACLE:
        existing = {r["table_name"] for r in query("SELECT table_name FROM user_tables")}
    else:
        existing = {r["name"].upper() for r in query("SELECT name FROM sqlite_master WHERE type = 'table'")}
    if "MOVIE_IMAGES" not in existing:
        execute("""CREATE TABLE Movie_Images (movie_id numeric primary key REFERENCES Movies(movie_id),
                   mime_type varchar(30) NOT NULL, image blob NOT NULL, updated_at numeric NOT NULL)""")
    if "USER_LOGINS" not in existing:
        execute("""CREATE TABLE User_Logins (user_id numeric primary key REFERENCES Users(user_id),
                   password_hash varchar(255) NOT NULL)""")

    for u in query("""SELECT user_id FROM Users
                      WHERE user_id NOT IN (SELECT user_id FROM User_Logins)"""):
        execute("INSERT INTO User_Logins (user_id, password_hash) VALUES (:i, :h)",
                i=u["user_id"], h=generate_password_hash(DEFAULT_PASSWORD, method="pbkdf2:sha256"))

    for m in query("""SELECT movie_id, title FROM Movies
                      WHERE movie_id NOT IN (SELECT movie_id FROM Movie_Images)"""):
        name = "".join(c for c in m["title"].lower() if c.isalnum())
        path = os.path.join(SEED_IMAGES, name + ".jpg")
        if os.path.exists(path):
            with open(path, "rb") as f:
                save_image(m["movie_id"], "image/jpeg", f.read())


def save_image(movie_id, mime, data):
    values = dict(i=movie_id, m=mime, b=data, t=time.time_ns() // 1_000_000)
    if query("SELECT movie_id FROM Movie_Images WHERE movie_id = :i", i=movie_id):
        execute("UPDATE Movie_Images SET mime_type = :m, image = :b, updated_at = :t WHERE movie_id = :i", **values)
    else:
        execute("INSERT INTO Movie_Images (movie_id, mime_type, image, updated_at) VALUES (:i, :m, :b, :t)", **values)


def next_id(table, column):
    return query(f"SELECT COALESCE(MAX({column}), 0) + 1 AS n FROM {table}")[0]["n"]


def db_date(d):
    return d if USE_ORACLE else d.isoformat()


def db_now():
    now = datetime.datetime.now().replace(microsecond=0)
    return now if USE_ORACLE else str(now)


def text(v):
    """Make a value JSON friendly (dates and timestamps become strings)."""
    return None if v is None else str(v)
