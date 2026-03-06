import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { apiGet, apiPost } from '../api'
import { useAuth } from '../auth'

type Seat = {
  id: string
  row_label: string
  seat_number: number
  seat_type: string
  status: 'AVAILABLE' | 'HELD' | 'BOOKED'
  held_until?: string | null
}

type LockRes = { lock_id: string; expires_at: string; seat_ids: string[] }
type BookingRes = { id: string; confirmation_code: string; total_amount_cents: number; currency: string }

export function SeatsPage() {
  const { showtimeId } = useParams()
  const { token } = useAuth()
  const nav = useNavigate()

  const [seats, setSeats] = useState<Seat[]>([])
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [lock, setLock] = useState<LockRes | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [bookingMsg, setBookingMsg] = useState<string | null>(null)

  const load = async () => {
    if (!showtimeId) return
    setLoading(true)
    setError(null)
    try {
      const data = await apiGet<Seat[]>(`/showtimes/${showtimeId}/seats`)
      setSeats(data)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    const t = window.setInterval(() => void load(), 2500)
    return () => window.clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showtimeId])

  const grouped = useMemo(() => {
    const rows = new Map<string, Seat[]>()
    for (const s of seats) {
      const arr = rows.get(s.row_label) ?? []
      arr.push(s)
      rows.set(s.row_label, arr)
    }
    for (const arr of rows.values()) arr.sort((a, b) => a.seat_number - b.seat_number)
    return Array.from(rows.entries()).sort(([a], [b]) => a.localeCompare(b))
  }, [seats])

  const selectedSeats = useMemo(() => seats.filter((s) => selected.has(s.id)), [seats, selected])

  const toggle = (seat: Seat) => {
    if (seat.status !== 'AVAILABLE' && !selected.has(seat.id)) return
    const next = new Set(selected)
    if (next.has(seat.id)) next.delete(seat.id)
    else next.add(seat.id)
    setSelected(next)
    setLock(null)
    setBookingMsg(null)
  }

  const hold = async () => {
    if (!token || !showtimeId) return
    setError(null)
    setBookingMsg(null)
    try {
      const res = await apiPost<LockRes>(`/showtimes/${showtimeId}/locks`, { seat_ids: Array.from(selected) }, token)
      setLock(res)
    } catch (e) {
      setError((e as Error).message)
      await load()
    }
  }

  const book = async () => {
    if (!token || !showtimeId || !lock) return
    setError(null)
    setBookingMsg(null)
    try {
      const res = await apiPost<BookingRes>('/bookings', { showtime_id: showtimeId, seat_ids: lock.seat_ids, lock_id: lock.lock_id }, token)
      setBookingMsg(`Booked! Confirmation: ${res.confirmation_code}`)
      setSelected(new Set())
      setLock(null)
      await load()
      window.setTimeout(() => nav('/bookings'), 600)
    } catch (e) {
      setError((e as Error).message)
      await load()
    }
  }

  const lockExpiresIn = useMemo(() => {
    if (!lock) return null
    const exp = new Date(lock.expires_at).getTime()
    const now = Date.now()
    return Math.max(0, Math.floor((exp - now) / 1000))
  }, [lock])

  if (!showtimeId) return <div className="card">Missing showtime.</div>

  return (
    <div className="grid grid-2">
      <div className="card">
        <div style={{ fontWeight: 900, fontSize: 18 }}>Pick seats</div>
        <div className="muted" style={{ marginTop: 4, fontSize: 13 }}>
          Draft mode: seat updates are polled every 2.5s; holds last ~2 minutes.
        </div>

        {loading ? (
          <div style={{ marginTop: 12 }}>Loading seats…</div>
        ) : error ? (
          <div style={{ marginTop: 12, color: '#b91c1c' }}>Error: {error}</div>
        ) : (
          <div style={{ marginTop: 12, display: 'grid', gap: 12 }}>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <div className="muted">Legend:</div>
              <div className="seat available">A</div><span className="muted">Available</span>
              <div className="seat selected">S</div><span className="muted">Selected</span>
              <div className="seat held">H</div><span className="muted">Held</span>
              <div className="seat booked">B</div><span className="muted">Booked</span>
            </div>
            {grouped.map(([row, rowSeats]) => (
              <div key={row}>
                <div className="muted" style={{ marginBottom: 6, fontWeight: 700 }}>Row {row}</div>
                <div className="seat-map">
                  {rowSeats.map((s) => {
                    const isSel = selected.has(s.id)
                    const cls = isSel ? 'seat selected' : `seat ${s.status.toLowerCase()}`
                    return (
                      <button
                        key={s.id}
                        className={cls}
                        onClick={() => toggle(s)}
                        title={`${row}${s.seat_number} (${s.status})`}
                        disabled={s.status !== 'AVAILABLE' && !isSel}
                        style={{ padding: 0 }}
                      >
                        {row}{s.seat_number}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card">
        <div style={{ fontWeight: 900, fontSize: 18 }}>Summary</div>
        <div className="muted" style={{ marginTop: 6 }}>
          Selected: {selectedSeats.length ? selectedSeats.map((s) => `${s.row_label}${s.seat_number}`).join(', ') : '—'}
        </div>
        {lock && (
          <div className="muted" style={{ marginTop: 6 }}>
            Hold expires in: {lockExpiresIn}s
          </div>
        )}
        {bookingMsg && <div style={{ marginTop: 10, color: '#047857', fontWeight: 700 }}>{bookingMsg}</div>}
        {error && <div style={{ marginTop: 10, color: '#b91c1c' }}>Error: {error}</div>}

        <div style={{ marginTop: 14, display: 'grid', gap: 10 }}>
          <button className="primary" disabled={!selected.size || !!lock} onClick={() => void hold()}>
            Hold seats
          </button>
          <button className="primary" disabled={!lock} onClick={() => void book()}>
            Confirm booking
          </button>
          <button
            disabled={!lock}
            onClick={async () => {
              if (!token || !lock) return
              await apiPost(`/showtimes/${showtimeId}/locks/${lock.lock_id}`, {}, token, 'DELETE')
              setLock(null)
              await load()
            }}
          >
            Release hold
          </button>
          <button onClick={() => nav(-1)}>Back</button>
        </div>
      </div>
    </div>
  )
}

