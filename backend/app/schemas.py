from __future__ import annotations

import datetime as dt
from typing import Literal

from pydantic import BaseModel, EmailStr, Field


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    name: str = Field(min_length=1)


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    id: str
    email: EmailStr
    name: str
    role: Literal["USER", "ADMIN"]


class MovieOut(BaseModel):
    id: str
    title: str
    synopsis: str
    runtime_minutes: int
    genre: str
    rating: str
    poster_url: str


class MovieCreateIn(BaseModel):
    title: str = Field(min_length=1)
    synopsis: str = ""
    runtime_minutes: int = Field(ge=1, le=600, default=120)
    genre: str = "Drama"
    rating: str = "PG-13"
    poster_url: str = ""


class ShowtimeOut(BaseModel):
    id: str
    movie_id: str
    auditorium_id: str
    starts_at: dt.datetime
    base_price_cents: int
    currency: str
    theatre_name: str
    city: str


SeatStatus = Literal["AVAILABLE", "HELD", "BOOKED"]


class SeatOut(BaseModel):
    id: str
    row_label: str
    seat_number: int
    seat_type: str
    status: SeatStatus
    held_until: dt.datetime | None = None


class LockSeatsIn(BaseModel):
    seat_ids: list[str] = Field(min_length=1)


class LockSeatsOut(BaseModel):
    lock_id: str
    expires_at: dt.datetime
    seat_ids: list[str]


class CreateBookingIn(BaseModel):
    showtime_id: str
    seat_ids: list[str] = Field(min_length=1)
    lock_id: str


class BookingItemOut(BaseModel):
    seat_id: str
    price_cents: int


class BookingOut(BaseModel):
    id: str
    showtime_id: str
    status: str
    confirmation_code: str
    total_amount_cents: int
    currency: str
    created_at: dt.datetime
    items: list[BookingItemOut]

