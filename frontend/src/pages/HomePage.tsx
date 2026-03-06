import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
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

export function HomePage() {
  const [q, setQ] = useState('')
  const [movies, setMovies] = useState<Movie[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await apiGet<Movie[]>(`/movies${q ? `?q=${encodeURIComponent(q)}` : ''}`)
      setMovies(data)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const header = useMemo(() => {
    if (loading) return 'Loading movies…'
    if (error) return `Error: ${error}`
    if (!movies.length) return 'No movies yet.'
    return `Now playing (${movies.length})`
  }, [loading, error, movies.length])

  return (
    <div className="grid" style={{ gap: 16 }}>
      <div className="card">
        <div style={{ display: 'flex', gap: 12, alignItems: 'end', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 220 }}>
            <div style={{ fontWeight: 700 }}>Search</div>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by title…" />
          </div>
          <button className="primary" onClick={() => void load()} disabled={loading}>
            Search
          </button>
        </div>
      </div>

      <div style={{ fontWeight: 800, fontSize: 18 }}>{header}</div>

      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
        {movies.map((m) => (
          <Link key={m.id} to={`/movies/${m.id}`}>
            <div className="card" style={{ height: '100%' }}>
              <div style={{ fontWeight: 800, fontSize: 16 }}>{m.title}</div>
              <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                {m.genre} · {m.rating} · {m.runtime_minutes} min
              </div>
              <div style={{ marginTop: 10, fontSize: 13 }} className="muted">
                {m.synopsis ? `${m.synopsis.slice(0, 120)}${m.synopsis.length > 120 ? '…' : ''}` : '—'}
              </div>
              <div style={{ marginTop: 12, fontWeight: 700 }}>View showtimes →</div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}

