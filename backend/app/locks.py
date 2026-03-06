from __future__ import annotations

import datetime as dt
import uuid

from fastapi import HTTPException, status


class SeatLockStore:
    """
    Simple in-memory lock store (single-process dev draft).
    In production, replace with Redis SET NX + TTL.
    """

    def __init__(self, ttl_seconds: int = 120):
        self.ttl_seconds = ttl_seconds
        # lock_id -> (user_id, showtime_id, seat_ids, expires_at)
        self._locks: dict[str, tuple[str, str, set[str], dt.datetime]] = {}

    def _now(self) -> dt.datetime:
        return dt.datetime.now(dt.timezone.utc)

    def _gc(self) -> None:
        now = self._now()
        expired = [lid for lid, (_, _, _, exp) in self._locks.items() if exp <= now]
        for lid in expired:
            self._locks.pop(lid, None)

    def get_held_seats_for_showtime(self, showtime_id: str) -> dict[str, dt.datetime]:
        self._gc()
        out: dict[str, dt.datetime] = {}
        for _, (_, st_id, seat_ids, exp) in self._locks.items():
            if st_id == showtime_id:
                for sid in seat_ids:
                    out[sid] = exp
        return out

    def create_lock(self, *, user_id: str, showtime_id: str, seat_ids: list[str], already_held_seat_ids: set[str]) -> tuple[str, dt.datetime]:
        self._gc()
        requested = set(seat_ids)
        conflict = sorted(requested.intersection(already_held_seat_ids))
        if conflict:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={"code": "SEATS_HELD", "message": "Some seats are currently held", "seatIds": conflict},
            )
        lock_id = str(uuid.uuid4())
        exp = self._now() + dt.timedelta(seconds=self.ttl_seconds)
        self._locks[lock_id] = (user_id, showtime_id, requested, exp)
        return lock_id, exp

    def validate_lock(self, *, lock_id: str, user_id: str, showtime_id: str, seat_ids: list[str]) -> None:
        self._gc()
        lock = self._locks.get(lock_id)
        if not lock:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail={"code": "LOCK_EXPIRED", "message": "Seat hold expired"})
        lock_user_id, lock_showtime_id, lock_seat_ids, exp = lock
        if lock_user_id != user_id or lock_showtime_id != showtime_id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Lock does not belong to user")
        requested = set(seat_ids)
        if not requested.issubset(lock_seat_ids):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail={"code": "LOCK_MISMATCH", "message": "Lock does not cover all seats"})
        if exp <= self._now():
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail={"code": "LOCK_EXPIRED", "message": "Seat hold expired"})

    def release_lock(self, lock_id: str) -> None:
        self._locks.pop(lock_id, None)


seat_locks = SeatLockStore(ttl_seconds=120)

