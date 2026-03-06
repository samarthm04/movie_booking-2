from __future__ import annotations

import datetime as dt
import uuid

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


def _uuid() -> str:
    return str(uuid.uuid4())


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=_uuid)
    email: Mapped[str] = mapped_column(String, unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String)
    name: Mapped[str] = mapped_column(String)
    role: Mapped[str] = mapped_column(String, default="USER")  # USER | ADMIN
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=lambda: dt.datetime.now(dt.timezone.utc))

    bookings: Mapped[list["Booking"]] = relationship(back_populates="user")


class Movie(Base):
    __tablename__ = "movies"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=_uuid)
    title: Mapped[str] = mapped_column(String, index=True)
    synopsis: Mapped[str] = mapped_column(Text, default="")
    runtime_minutes: Mapped[int] = mapped_column(Integer, default=120)
    genre: Mapped[str] = mapped_column(String, default="Drama")
    rating: Mapped[str] = mapped_column(String, default="PG-13")
    poster_url: Mapped[str] = mapped_column(String, default="")
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=lambda: dt.datetime.now(dt.timezone.utc))

    showtimes: Mapped[list["Showtime"]] = relationship(back_populates="movie")


class Theatre(Base):
    __tablename__ = "theatres"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=_uuid)
    name: Mapped[str] = mapped_column(String)
    city: Mapped[str] = mapped_column(String, index=True, default="")
    address: Mapped[str] = mapped_column(String, default="")

    auditoriums: Mapped[list["Auditorium"]] = relationship(back_populates="theatre")


class Auditorium(Base):
    __tablename__ = "auditoriums"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=_uuid)
    theatre_id: Mapped[str] = mapped_column(String, ForeignKey("theatres.id"), index=True)
    name: Mapped[str] = mapped_column(String, default="Screen 1")

    theatre: Mapped["Theatre"] = relationship(back_populates="auditoriums")
    seats: Mapped[list["Seat"]] = relationship(back_populates="auditorium")
    showtimes: Mapped[list["Showtime"]] = relationship(back_populates="auditorium")


class Seat(Base):
    __tablename__ = "seats"
    __table_args__ = (UniqueConstraint("auditorium_id", "row_label", "seat_number", name="uq_seat"),)

    id: Mapped[str] = mapped_column(String, primary_key=True, default=_uuid)
    auditorium_id: Mapped[str] = mapped_column(String, ForeignKey("auditoriums.id"), index=True)
    row_label: Mapped[str] = mapped_column(String)
    seat_number: Mapped[int] = mapped_column(Integer)
    seat_type: Mapped[str] = mapped_column(String, default="REGULAR")

    auditorium: Mapped["Auditorium"] = relationship(back_populates="seats")


class Showtime(Base):
    __tablename__ = "showtimes"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=_uuid)
    movie_id: Mapped[str] = mapped_column(String, ForeignKey("movies.id"), index=True)
    auditorium_id: Mapped[str] = mapped_column(String, ForeignKey("auditoriums.id"), index=True)
    starts_at: Mapped[dt.datetime] = mapped_column(DateTime, index=True)
    base_price_cents: Mapped[int] = mapped_column(Integer, default=1200)
    currency: Mapped[str] = mapped_column(String, default="USD")

    movie: Mapped["Movie"] = relationship(back_populates="showtimes")
    auditorium: Mapped["Auditorium"] = relationship(back_populates="showtimes")
    bookings: Mapped[list["Booking"]] = relationship(back_populates="showtime")


class Booking(Base):
    __tablename__ = "bookings"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(String, ForeignKey("users.id"), index=True)
    showtime_id: Mapped[str] = mapped_column(String, ForeignKey("showtimes.id"), index=True)
    status: Mapped[str] = mapped_column(String, default="CONFIRMED")  # CONFIRMED | CANCELLED
    confirmation_code: Mapped[str] = mapped_column(String, unique=True, index=True)
    total_amount_cents: Mapped[int] = mapped_column(Integer, default=0)
    currency: Mapped[str] = mapped_column(String, default="USD")
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=lambda: dt.datetime.now(dt.timezone.utc))
    cancelled_at: Mapped[dt.datetime | None] = mapped_column(DateTime, nullable=True)

    user: Mapped["User"] = relationship(back_populates="bookings")
    showtime: Mapped["Showtime"] = relationship(back_populates="bookings")
    items: Mapped[list["BookingItem"]] = relationship(back_populates="booking", cascade="all, delete-orphan")


class BookingItem(Base):
    __tablename__ = "booking_items"
    __table_args__ = (UniqueConstraint("showtime_id", "seat_id", name="uq_showtime_seat"),)

    id: Mapped[str] = mapped_column(String, primary_key=True, default=_uuid)
    booking_id: Mapped[str] = mapped_column(String, ForeignKey("bookings.id"), index=True)
    showtime_id: Mapped[str] = mapped_column(String, ForeignKey("showtimes.id"), index=True)
    seat_id: Mapped[str] = mapped_column(String, ForeignKey("seats.id"))
    price_cents: Mapped[int] = mapped_column(Integer, default=1200)

    booking: Mapped["Booking"] = relationship(back_populates="items")

