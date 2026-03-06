from __future__ import annotations

import datetime as dt

from sqlalchemy.orm import Session

from .auth import hash_password
from .models import Auditorium, Movie, Seat, Showtime, Theatre, User


def seed_if_empty(db: Session) -> None:
    has_users = db.query(User).first() is not None
    has_movies = db.query(Movie).first() is not None
    has_theatres = db.query(Theatre).first() is not None
    if has_users and has_movies and has_theatres:
        return

    # Admin + demo user
    if not has_users:
        admin = User(email="admin@example.com", name="Admin", role="ADMIN", password_hash=hash_password("admin123"))
        user = User(email="user@example.com", name="Demo User", role="USER", password_hash=hash_password("user1234"))
        db.add_all([admin, user])
        db.flush()

    if not has_movies:
        sample_movies = [
            Movie(
                title="The Sample Movie",
                synopsis="A simple demo movie used for the first draft.",
                runtime_minutes=110,
                genre="Action",
                rating="PG-13",
                poster_url="",
            ),
            Movie(
                title="Midnight Metro",
                synopsis="A weary conductor discovers a pattern in the late-night routes that may not be human-made.",
                runtime_minutes=102,
                genre="Thriller",
                rating="PG-13",
                poster_url="",
            ),
            Movie(
                title="Orbit of Tomorrow",
                synopsis="A rookie flight director and a veteran pilot race a solar storm to bring a stranded crew home.",
                runtime_minutes=124,
                genre="Sci‑Fi",
                rating="PG-13",
                poster_url="",
            ),
            Movie(
                title="Cedar & Salt",
                synopsis="A chef returns to her coastal hometown to rebuild the family restaurant—and reconcile old friendships.",
                runtime_minutes=116,
                genre="Drama",
                rating="PG",
                poster_url="",
            ),
            Movie(
                title="The Last Laugh Club",
                synopsis="A struggling open-mic night becomes the unlikely place where a group of strangers finds a second chance.",
                runtime_minutes=98,
                genre="Comedy",
                rating="PG-13",
                poster_url="",
            ),
            Movie(
                title="The Painted Forest",
                synopsis="A nature photographer follows mysterious pigments through the woods and uncovers a forgotten story.",
                runtime_minutes=109,
                genre="Mystery",
                rating="PG",
                poster_url="",
            ),
        ]
        db.add_all(sample_movies)
        db.flush()

    if not has_theatres:
        t = Theatre(name="Downtown Cinema", city="Sample City", address="123 Main St")
        db.add(t)
        db.flush()

        a = Auditorium(theatre_id=t.id, name="Screen 1")
        db.add(a)
        db.flush()

        # Seat map: rows A-E, seats 1-10
        seats = []
        for row in ["A", "B", "C", "D", "E"]:
            for n in range(1, 11):
                seats.append(Seat(auditorium_id=a.id, row_label=row, seat_number=n, seat_type="REGULAR"))
        db.add_all(seats)
        db.flush()

    # Showtimes (create a few upcoming times for each movie)
    movie = db.query(Movie).first()
    auditorium = db.query(Auditorium).first()
    if movie and auditorium and db.query(Showtime).first() is None:
        base = dt.datetime.now(dt.timezone.utc).replace(minute=0, second=0, microsecond=0) + dt.timedelta(hours=2)
        movies = db.query(Movie).order_by(Movie.created_at.asc()).all()

        # One auditorium in this draft, so stagger times throughout the day.
        for i, m in enumerate(movies):
            for j in range(3):
                starts = base + dt.timedelta(hours=(i * 3) + (j * 24))
                price = 1000 + (i % 3) * 200  # $10.00 / $12.00 / $14.00
                db.add(
                    Showtime(
                        movie_id=m.id,
                        auditorium_id=auditorium.id,
                        starts_at=starts,
                        base_price_cents=price,
                        currency="USD",
                    )
                )

    db.commit()

