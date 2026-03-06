import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { apiGet } from '../api'

type Movie = {
  id: string
  title: string
  synopsis: string
  runtime_minutes: number
  genre: string
  rating: string
  poster_url: string
}

type Showtime = {
  id: string
  movie_id: string
  auditorium_id: string
  starts_at: string
  base_price_cents: number
  currency: string
  theatre_name: string
  city: string
}

export function MoviePage() {
  const { movieId } = useParams()
  const [movie, setMovie] = useState<Movie | null>(null)
  const [showtimes, setShowtimes] = useState<Showtime[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const run = async () => {
      if (!movieId) return
      setLoading(true)
      setError(null)
      try {
        const m = await apiGet<Movie>(`/movies/${movieId}`)
        const st = await apiGet<Showtime[]>(`/movies/${movieId}/showtimes`)
        setMovie(m)
        setShowtimes(st)
      } catch (e) {
        setError((e as Error).message)
      } finally {
        setLoading(false)
      }
    }
    void run()
  }, [movieId])

  if (loading) return <div className="card">Loading…</div>
  if (error) return <div className="card">Error: {error}</div>
  if (!movie) return <div className="card">Movie not found.</div>

  return (
    <div className="grid" style={{ gap: 16 }}>
      <div className="card">
        <div style={{ fontWeight: 900, fontSize: 22 }}>{movie.title}</div>
        <div className="muted" style={{ marginTop: 6 }}>
          {movie.genre} · {movie.rating} · {movie.runtime_minutes} min
        </div>
        <div style={{ marginTop: 10 }}>{movie.synopsis || '—'}</div>
      </div>

      <div className="card">
        <div style={{ fontWeight: 800, marginBottom: 8 }}>Showtimes</div>
        {!showtimes.length ? (
          <div className="muted">No showtimes scheduled (seed data creates one by default).</div>
        ) : (
          <div className="grid" style={{ gap: 8 }}>
            {showtimes.map((st) => {
              const when = new Date(st.starts_at)
              return (
                <Link key={st.id} to={`/showtimes/${st.id}/seats`}>
                  <div className="card" style={{ padding: 12 }}>
                    <div style={{ fontWeight: 800 }}>
                      {st.theatre_name} · {st.city}
                    </div>
                    <div className="muted" style={{ fontSize: 13 }}>
                      {when.toLocaleString()} · ${(st.base_price_cents / 100).toFixed(2)} {st.currency}
                    </div>
                    <div style={{ marginTop: 6, fontWeight: 700 }}>Select seats →</div>
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

