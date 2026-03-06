# Movie Booking (First Draft)

This is a minimal end-to-end draft of an online movie booking system.

## What’s included

- FastAPI backend (SQLite) with:
  - Auth (JWT): register/login/me
  - Movies: list/detail + showtimes
  - Seats: snapshot + simple in-memory holds
  - Bookings: create/list/cancel
  - Admin: create/update/delete movies (role-based)
- React frontend (Vite + TS) with:
  - Login/register
  - Browse movies → showtimes → seat selection → book
  - Booking history + cancel
  - Admin movies page

## Run backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Backend seeds demo accounts + one movie/showtime on first run:

- `admin@example.com / admin123`
- `user@example.com / user1234`

## Run frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

# movie_booking-2
# movie_booking-2
# movie_booking-2
