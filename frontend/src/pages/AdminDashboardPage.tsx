import { useEffect, useState } from 'react'
import { apiGet } from '../api'
import { useAuth } from '../auth'

type Overview = {
  users: number
  movies: number
  showtimes: number
  bookings: number
  total_revenue_cents: number
}

type AdminBooking = {
  id: string
  user_email: string
  movie_title: string
  theatre_name: string
  city: string
  starts_at: string
  status: string
  total_amount_cents: number
  currency: string
  created_at: string
  confirmation_code: string
}

export function AdminDashboardPage() {
  const { token } = useAuth()
  const [overview, setOverview] = useState<Overview | null>(null)
  const [bookings, setBookings] = useState<AdminBooking[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const load = async () => {
      if (!token) return
      setLoading(true)
      setError(null)
      try {
        const [ov, bks] = await Promise.all([
          apiGet<Overview>('/admin/overview', token),
          apiGet<AdminBooking[]>('/admin/bookings', token),
        ])
        setOverview(ov)
        setBookings(bks)
      } catch (e) {
        setError((e as Error).message)
      } finally {
        setLoading(false)
      }
    }
    void load()
  }, [token])

  const fmtMoney = (cents: number, currency: string) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(cents / 100)

  return (
    <div className="grid" style={{ gap: 16 }}>
      <div className="card">
        <div style={{ fontWeight: 900, fontSize: 20 }}>Admin dashboard</div>
        <div className="muted" style={{ marginTop: 4, fontSize: 13 }}>
          High level view of users, movies and bookings.
        </div>
      </div>

      {loading ? (
        <div className="card">Loading…</div>
      ) : error ? (
        <div className="card">Error: {error}</div>
      ) : (
        <>
          {overview && (
            <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12 }}>
              <StatCard label="Users" value={overview.users.toLocaleString()} />
              <StatCard label="Movies" value={overview.movies.toLocaleString()} />
              <StatCard label="Showtimes" value={overview.showtimes.toLocaleString()} />
              <StatCard label="Bookings" value={overview.bookings.toLocaleString()} />
              <StatCard
                label="Total revenue"
                value={fmtMoney(overview.total_revenue_cents, 'USD')}
              />
            </div>
          )}

          <div className="card">
            <div style={{ fontWeight: 800, marginBottom: 10 }}>Recent bookings</div>
            {bookings.length === 0 ? (
              <div className="muted" style={{ fontSize: 13 }}>
                No bookings yet.
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 8 }}>
                {bookings.map((b) => (
                  <div
                    key={b.id}
                    style={{
                      display: 'grid',
                      gap: 6,
                      gridTemplateColumns: 'minmax(0,2fr) minmax(0,1.6fr) minmax(0,1.1fr)',
                      alignItems: 'center',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>{b.movie_title}</div>
                      <div className="muted" style={{ fontSize: 12 }}>
                        {b.theatre_name} · {b.city}
                      </div>
                    </div>
                    <div>
                      <div className="muted" style={{ fontSize: 12 }}>
                        {new Date(b.starts_at).toLocaleString()}
                      </div>
                      <div style={{ fontSize: 13, fontWeight: 500 }}>
                        {fmtMoney(b.total_amount_cents, b.currency)}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', fontSize: 12 }}>
                      <span
                        style={{
                          padding: '4px 10px',
                          borderRadius: 999,
                          border: '1px solid rgba(148,163,184,0.5)',
                          textTransform: 'uppercase',
                        }}
                      >
                        {b.status}
                      </span>
                      <div className="muted" style={{ marginTop: 4 }}>
                        {b.user_email}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="card">
      <div className="muted" style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.08 }}>
        {label}
      </div>
      <div style={{ fontWeight: 800, fontSize: 20, marginTop: 6 }}>{value}</div>
    </div>
  )
}

