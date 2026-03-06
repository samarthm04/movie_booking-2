from __future__ import annotations

import datetime as dt
import random
import string
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from . import models
from .auth import create_access_token, get_current_user, get_user_by_email, hash_password, require_admin, verify_password
from .db import Base, SessionLocal, engine, get_db
from .locks import seat_locks
from .schemas import (
    BookingOut,
    CreateBookingIn,
    LockSeatsIn,
    LockSeatsOut,
    LoginIn,
    MovieCreateIn,
    MovieOut,
    RegisterIn,
    SeatOut,
    ShowtimeOut,
    Token,
    UserOut,
)
from .seed import seed_if_empty


def _code(n: int = 8) -> str:
    alphabet = string.ascii_uppercase + string.digits
    return "".join(random.choice(alphabet) for _ in range(n))


app = FastAPI(title="Movie Booking (Draft)", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def _startup() -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_if_empty(db)
    finally:
        db.close()


# ---- Auth ----
@app.post("/api/auth/register", response_model=UserOut)
def register(payload: RegisterIn, db: Annotated[Session, Depends(get_db)]):
    existing = get_user_by_email(db, payload.email)
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")
    user = models.User(email=payload.email, name=payload.name, password_hash=hash_password(payload.password), role="USER")
    db.add(user)
    db.commit()
    db.refresh(user)
    return UserOut(id=user.id, email=user.email, name=user.name, role=user.role)


@app.post("/api/auth/login", response_model=Token)
def login(payload: LoginIn, db: Annotated[Session, Depends(get_db)]):
    user = get_user_by_email(db, payload.email)
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    token = create_access_token(sub=user.id, role=user.role)
    return Token(access_token=token)


@app.post("/api/auth/login-form", response_model=Token)
def login_form(form: Annotated[OAuth2PasswordRequestForm, Depends()], db: Annotated[Session, Depends(get_db)]):
    user = get_user_by_email(db, form.username)
    if not user or not verify_password(form.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    return Token(access_token=create_access_token(sub=user.id, role=user.role))


@app.get("/api/auth/me", response_model=UserOut)
def me(user: Annotated[models.User, Depends(get_current_user)]):
    return UserOut(id=user.id, email=user.email, name=user.name, role=user.role)


# ---- Movies ----
@app.get("/api/movies", response_model=list[MovieOut])
def list_movies(q: str | None = None, db: Session = Depends(get_db)):
    query = db.query(models.Movie)
    if q:
        query = query.filter(models.Movie.title.ilike(f"%{q}%"))
    items = query.order_by(models.Movie.created_at.desc()).all()
    return [
        MovieOut(
            id=m.id,
            title=m.title,
            synopsis=m.synopsis,
            runtime_minutes=m.runtime_minutes,
            genre=m.genre,
            rating=m.rating,
            poster_url=m.poster_url,
        )
        for m in items
    ]


@app.get("/api/movies/{movie_id}", response_model=MovieOut)
def get_movie(movie_id: str, db: Annotated[Session, Depends(get_db)]):
    m = db.query(models.Movie).filter(models.Movie.id == movie_id).first()
    if not m:
        raise HTTPException(status_code=404, detail="Movie not found")
    return MovieOut(
        id=m.id,
        title=m.title,
        synopsis=m.synopsis,
        runtime_minutes=m.runtime_minutes,
        genre=m.genre,
        rating=m.rating,
        poster_url=m.poster_url,
    )


@app.get("/api/movies/{movie_id}/showtimes", response_model=list[ShowtimeOut])
def movie_showtimes(movie_id: str, db: Annotated[Session, Depends(get_db)]):
    rows = (
        db.query(models.Showtime, models.Auditorium, models.Theatre)
        .join(models.Auditorium, models.Auditorium.id == models.Showtime.auditorium_id)
        .join(models.Theatre, models.Theatre.id == models.Auditorium.theatre_id)
        .filter(models.Showtime.movie_id == movie_id)
        .order_by(models.Showtime.starts_at.asc())
        .all()
    )
    out: list[ShowtimeOut] = []
    for st, aud, th in rows:
        out.append(
            ShowtimeOut(
                id=st.id,
                movie_id=st.movie_id,
                auditorium_id=st.auditorium_id,
                starts_at=st.starts_at.replace(tzinfo=dt.timezone.utc) if st.starts_at.tzinfo is None else st.starts_at,
                base_price_cents=st.base_price_cents,
                currency=st.currency,
                theatre_name=th.name,
                city=th.city,
            )
        )
    return out


# ---- Seat snapshot + locks ----
@app.get("/api/showtimes/{showtime_id}/seats", response_model=list[SeatOut])
def showtime_seats(showtime_id: str, db: Annotated[Session, Depends(get_db)]):
    st = db.query(models.Showtime).filter(models.Showtime.id == showtime_id).first()
    if not st:
        raise HTTPException(status_code=404, detail="Showtime not found")

    seats = (
        db.query(models.Seat)
        .filter(models.Seat.auditorium_id == st.auditorium_id)
        .order_by(models.Seat.row_label.asc(), models.Seat.seat_number.asc())
        .all()
    )

    booked = {
        bi.seat_id
        for bi in db.query(models.BookingItem)
        .join(models.Booking, models.Booking.id == models.BookingItem.booking_id)
        .filter(models.BookingItem.showtime_id == showtime_id, models.Booking.status == "CONFIRMED")
        .all()
    }
    held = seat_locks.get_held_seats_for_showtime(showtime_id)

    out: list[SeatOut] = []
    for s in seats:
        if s.id in booked:
            out.append(SeatOut(id=s.id, row_label=s.row_label, seat_number=s.seat_number, seat_type=s.seat_type, status="BOOKED"))
        elif s.id in held:
            out.append(
                SeatOut(
                    id=s.id,
                    row_label=s.row_label,
                    seat_number=s.seat_number,
                    seat_type=s.seat_type,
                    status="HELD",
                    held_until=held[s.id],
                )
            )
        else:
            out.append(SeatOut(id=s.id, row_label=s.row_label, seat_number=s.seat_number, seat_type=s.seat_type, status="AVAILABLE"))
    return out


@app.post("/api/showtimes/{showtime_id}/locks", response_model=LockSeatsOut)
def lock_seats(
    showtime_id: str,
    payload: LockSeatsIn,
    user: Annotated[models.User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    st = db.query(models.Showtime).filter(models.Showtime.id == showtime_id).first()
    if not st:
        raise HTTPException(status_code=404, detail="Showtime not found")

    # Validate seats are from the same auditorium
    seat_rows = db.query(models.Seat).filter(models.Seat.id.in_(payload.seat_ids)).all()
    if len(seat_rows) != len(set(payload.seat_ids)):
        raise HTTPException(status_code=404, detail="One or more seats not found")
    if any(s.auditorium_id != st.auditorium_id for s in seat_rows):
        raise HTTPException(status_code=400, detail="Seat does not belong to showtime auditorium")

    # Seats already booked in DB
    booked = {
        bi.seat_id
        for bi in db.query(models.BookingItem)
        .join(models.Booking, models.Booking.id == models.BookingItem.booking_id)
        .filter(models.BookingItem.showtime_id == showtime_id, models.Booking.status == "CONFIRMED")
        .all()
    }
    conflict_booked = sorted(set(payload.seat_ids).intersection(booked))
    if conflict_booked:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "SEATS_BOOKED", "message": "Some seats are already booked", "seatIds": conflict_booked},
        )

    held = seat_locks.get_held_seats_for_showtime(showtime_id)
    lock_id, exp = seat_locks.create_lock(
        user_id=user.id,
        showtime_id=showtime_id,
        seat_ids=payload.seat_ids,
        already_held_seat_ids=set(held.keys()),
    )
    return LockSeatsOut(lock_id=lock_id, expires_at=exp, seat_ids=payload.seat_ids)


@app.delete("/api/showtimes/{showtime_id}/locks/{lock_id}")
def release_lock(showtime_id: str, lock_id: str, user: Annotated[models.User, Depends(get_current_user)]):
    # draft: no per-showtime validation needed; lock id is opaque
    seat_locks.release_lock(lock_id)
    return {"ok": True}


# ---- Bookings ----
@app.post("/api/bookings", response_model=BookingOut)
def create_booking(
    payload: CreateBookingIn,
    user: Annotated[models.User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    st = db.query(models.Showtime).filter(models.Showtime.id == payload.showtime_id).first()
    if not st:
        raise HTTPException(status_code=404, detail="Showtime not found")

    seat_locks.validate_lock(lock_id=payload.lock_id, user_id=user.id, showtime_id=payload.showtime_id, seat_ids=payload.seat_ids)

    seats = db.query(models.Seat).filter(models.Seat.id.in_(payload.seat_ids)).all()
    if len(seats) != len(set(payload.seat_ids)):
        raise HTTPException(status_code=404, detail="One or more seats not found")
    if any(s.auditorium_id != st.auditorium_id for s in seats):
        raise HTTPException(status_code=400, detail="Seat does not belong to showtime auditorium")

    total = st.base_price_cents * len(payload.seat_ids)
    booking = models.Booking(
        user_id=user.id,
        showtime_id=st.id,
        status="CONFIRMED",
        confirmation_code=_code(),
        total_amount_cents=total,
        currency=st.currency,
    )
    db.add(booking)
    db.flush()
    for sid in payload.seat_ids:
        db.add(
            models.BookingItem(
                booking_id=booking.id,
                showtime_id=st.id,
                seat_id=sid,
                price_cents=st.base_price_cents,
            )
        )
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail={"code": "SEATS_TAKEN", "message": "One or more seats were just booked"})
    finally:
        seat_locks.release_lock(payload.lock_id)

    db.refresh(booking)
    items = [{"seat_id": it.seat_id, "price_cents": it.price_cents} for it in booking.items]
    return BookingOut(
        id=booking.id,
        showtime_id=booking.showtime_id,
        status=booking.status,
        confirmation_code=booking.confirmation_code,
        total_amount_cents=booking.total_amount_cents,
        currency=booking.currency,
        created_at=booking.created_at,
        items=items,
    )


@app.get("/api/bookings", response_model=list[BookingOut])
def my_bookings(user: Annotated[models.User, Depends(get_current_user)], db: Annotated[Session, Depends(get_db)]):
    rows = (
        db.query(models.Booking)
        .filter(models.Booking.user_id == user.id)
        .order_by(models.Booking.created_at.desc())
        .all()
    )
    out: list[BookingOut] = []
    for b in rows:
        out.append(
            BookingOut(
                id=b.id,
                showtime_id=b.showtime_id,
                status=b.status,
                confirmation_code=b.confirmation_code,
                total_amount_cents=b.total_amount_cents,
                currency=b.currency,
                created_at=b.created_at,
                items=[{"seat_id": it.seat_id, "price_cents": it.price_cents} for it in b.items],
            )
        )
    return out


@app.post("/api/bookings/{booking_id}/cancel", response_model=BookingOut)
def cancel_booking(
    booking_id: str,
    user: Annotated[models.User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
):
    b = db.query(models.Booking).filter(models.Booking.id == booking_id, models.Booking.user_id == user.id).first()
    if not b:
        raise HTTPException(status_code=404, detail="Booking not found")
    if b.status == "CANCELLED":
        raise HTTPException(status_code=409, detail="Already cancelled")
    b.status = "CANCELLED"
    b.cancelled_at = dt.datetime.now(dt.timezone.utc)
    db.commit()
    db.refresh(b)
    return BookingOut(
        id=b.id,
        showtime_id=b.showtime_id,
        status=b.status,
        confirmation_code=b.confirmation_code,
        total_amount_cents=b.total_amount_cents,
        currency=b.currency,
        created_at=b.created_at,
        items=[{"seat_id": it.seat_id, "price_cents": it.price_cents} for it in b.items],
    )


# ---- Admin (overview + movies) ----

@app.get("/api/admin/overview")
def admin_overview(
    _: Annotated[models.User, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
):
    user_count = db.query(models.User).count()
    movie_count = db.query(models.Movie).count()
    showtime_count = db.query(models.Showtime).count()
    booking_count = db.query(models.Booking).count()
    total_revenue_cents = db.query(func.coalesce(func.sum(models.Booking.total_amount_cents), 0)).scalar() or 0

    return {
        "users": user_count,
        "movies": movie_count,
        "showtimes": showtime_count,
        "bookings": booking_count,
        "total_revenue_cents": int(total_revenue_cents),
    }


@app.get("/api/admin/bookings")
def admin_list_bookings(
    _: Annotated[models.User, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
):
    rows = (
        db.query(models.Booking, models.User, models.Showtime, models.Movie, models.Theatre)
        .join(models.User, models.User.id == models.Booking.user_id)
        .join(models.Showtime, models.Showtime.id == models.Booking.showtime_id)
        .join(models.Movie, models.Movie.id == models.Showtime.movie_id)
        .join(models.Auditorium, models.Auditorium.id == models.Showtime.auditorium_id)
        .join(models.Theatre, models.Theatre.id == models.Auditorium.theatre_id)
        .order_by(models.Booking.created_at.desc())
        .limit(100)
        .all()
    )

    out: list[dict] = []
    for b, u, st, m, th in rows:
        out.append(
            {
                "id": b.id,
                "user_email": u.email,
                "movie_title": m.title,
                "theatre_name": th.name,
                "city": th.city,
                "starts_at": st.starts_at,
                "status": b.status,
                "total_amount_cents": b.total_amount_cents,
                "currency": b.currency,
                "created_at": b.created_at,
                "confirmation_code": b.confirmation_code,
            }
        )
    return out


@app.post("/api/admin/movies", response_model=MovieOut)
def admin_create_movie(
    payload: MovieCreateIn,
    _: Annotated[models.User, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
):
    m = models.Movie(**payload.model_dump())
    db.add(m)
    db.commit()
    db.refresh(m)
    return MovieOut(
        id=m.id,
        title=m.title,
        synopsis=m.synopsis,
        runtime_minutes=m.runtime_minutes,
        genre=m.genre,
        rating=m.rating,
        poster_url=m.poster_url,
    )


@app.patch("/api/admin/movies/{movie_id}", response_model=MovieOut)
def admin_update_movie(
    movie_id: str,
    payload: MovieCreateIn,
    _: Annotated[models.User, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
):
    m = db.query(models.Movie).filter(models.Movie.id == movie_id).first()
    if not m:
        raise HTTPException(status_code=404, detail="Movie not found")
    for k, v in payload.model_dump().items():
        setattr(m, k, v)
    db.commit()
    db.refresh(m)
    return MovieOut(
        id=m.id,
        title=m.title,
        synopsis=m.synopsis,
        runtime_minutes=m.runtime_minutes,
        genre=m.genre,
        rating=m.rating,
        poster_url=m.poster_url,
    )


@app.delete("/api/admin/movies/{movie_id}")
def admin_delete_movie(
    movie_id: str,
    _: Annotated[models.User, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
):
    m = db.query(models.Movie).filter(models.Movie.id == movie_id).first()
    if not m:
        raise HTTPException(status_code=404, detail="Movie not found")
    db.delete(m)
    db.commit()
    return {"ok": True}

