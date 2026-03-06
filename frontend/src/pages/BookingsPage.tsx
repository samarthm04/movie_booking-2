import { useEffect, useState } from 'react'
import { apiPost, apiGet } from '../api'
import { useAuth } from '../auth'

type Booking = {
  id: string
  showtime_id: string
  status: string
  confirmation_code: string
  total_amount_cents: number
  currency: string
  created_at: string
  items: { seat_id: string; price_cents: number }[]
}

export function BookingsPage() {
  const { token } = useAuth()
  const [items, setItems] = useState<Booking[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    if (!token) return
    setLoading(true)
    setError(null)
    try {
      const data = await apiGet<Booking[]>('/bookings', token)
      setItems(data)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])

  return (
    <div className="grid" style={{ gap: 12 }}>
      <div className="card">
        <div style={{ fontWeight: 900, fontSize: 20 }}>My bookings</div>
        <div className="muted" style={{ marginTop: 4 }}>
          This draft shows basic history + cancellation.
        </div>
      </div>

      {loading ? (
        <div className="card">Loading…</div>
      ) : error ? (
        <div className="card">Error: {error}</div>
      ) : !items.length ? (
        <div className="card">No bookings yet.</div>
      ) : (
        items.map((b) => (
          <div key={b.id} className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontWeight: 900 }}>Confirmation: {b.confirmation_code}</div>
                <div className="muted" style={{ fontSize: 13 }}>
                  Status: {b.status} · Created: {new Date(b.created_at).toLocaleString()}
                </div>
                <div className="muted" style={{ fontSize: 13 }}>
                  Seats: {b.items.length} · Total: ${(b.total_amount_cents / 100).toFixed(2)} {b.currency}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <button
                  disabled={b.status !== 'CONFIRMED'}
                  onClick={async () => {
                    if (!token) return
                    await apiPost(`/bookings/${b.id}/cancel`, {}, token)
                    await load()
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  )
}

