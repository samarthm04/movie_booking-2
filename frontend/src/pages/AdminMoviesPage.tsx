import { useEffect, useState } from 'react'
import { apiGet, apiPost } from '../api'
import { useAuth } from '../auth'

type Movie = {
  id: string
  title: string
  synopsis: string
  runtime_minutes: number
  genre: string
  rating: string
  poster_url: string
}

export function AdminMoviesPage() {
  const { token } = useAuth()
  const [movies, setMovies] = useState<Movie[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [title, setTitle] = useState('')
  const [synopsis, setSynopsis] = useState('')
  const [runtime, setRuntime] = useState(120)
  const [genre, setGenre] = useState('Drama')
  const [rating, setRating] = useState('PG-13')

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await apiGet<Movie[]>('/movies')
      setMovies(data)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  return (
    <div className="grid" style={{ gap: 12 }}>
      <div className="card">
        <div style={{ fontWeight: 900, fontSize: 20 }}>Admin: Movies</div>
        <div className="muted" style={{ marginTop: 4 }}>
          Draft admin supports create/update/delete movies only.
        </div>
      </div>

      <div className="card">
        <div style={{ fontWeight: 800, marginBottom: 8 }}>Create movie</div>
        <div className="grid" style={{ gap: 10 }}>
          <div>
            <div style={{ fontWeight: 700, marginBottom: 6 }}>Title</div>
            <input value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div>
            <div style={{ fontWeight: 700, marginBottom: 6 }}>Synopsis</div>
            <textarea value={synopsis} onChange={(e) => setSynopsis(e.target.value)} rows={3} />
          </div>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
            <div>
              <div style={{ fontWeight: 700, marginBottom: 6 }}>Runtime (min)</div>
              <input type="number" value={runtime} onChange={(e) => setRuntime(parseInt(e.target.value || '0', 10))} />
            </div>
            <div>
              <div style={{ fontWeight: 700, marginBottom: 6 }}>Genre</div>
              <input value={genre} onChange={(e) => setGenre(e.target.value)} />
            </div>
            <div>
              <div style={{ fontWeight: 700, marginBottom: 6 }}>Rating</div>
              <input value={rating} onChange={(e) => setRating(e.target.value)} />
            </div>
          </div>
          <button
            className="primary"
            disabled={!token || !title.trim()}
            onClick={async () => {
              if (!token) return
              await apiPost('/admin/movies', { title, synopsis, runtime_minutes: runtime, genre, rating, poster_url: '' }, token)
              setTitle('')
              setSynopsis('')
              setRuntime(120)
              setGenre('Drama')
              setRating('PG-13')
              await load()
            }}
          >
            Create
          </button>
        </div>
      </div>

      {loading ? (
        <div className="card">Loading…</div>
      ) : error ? (
        <div className="card">Error: {error}</div>
      ) : (
        <div className="grid" style={{ gap: 10 }}>
          {movies.map((m) => (
            <MovieRow key={m.id} movie={m} token={token} onChanged={load} />
          ))}
        </div>
      )}
    </div>
  )
}

function MovieRow({ movie, token, onChanged }: { movie: Movie; token: string | null; onChanged: () => void }) {
  const [title, setTitle] = useState(movie.title)
  const [synopsis, setSynopsis] = useState(movie.synopsis)
  const [runtime, setRuntime] = useState(movie.runtime_minutes)
  const [genre, setGenre] = useState(movie.genre)
  const [rating, setRating] = useState(movie.rating)

  return (
    <div className="card">
      <div style={{ display: 'grid', gap: 8 }}>
        <div style={{ display: 'grid', gap: 8, gridTemplateColumns: '1fr 140px', alignItems: 'end' }}>
          <div>
            <div style={{ fontWeight: 700, marginBottom: 6 }}>Title</div>
            <input value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <button
            className="primary"
            disabled={!token}
            onClick={async () => {
              if (!token) return
              await apiPost(`/admin/movies/${movie.id}`, { title, synopsis, runtime_minutes: runtime, genre, rating, poster_url: '' }, token, 'PATCH')
              await onChanged()
            }}
          >
            Save
          </button>
        </div>
        <div>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>Synopsis</div>
          <textarea value={synopsis} onChange={(e) => setSynopsis(e.target.value)} rows={2} />
        </div>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10 }}>
          <div>
            <div style={{ fontWeight: 700, marginBottom: 6 }}>Runtime</div>
            <input type="number" value={runtime} onChange={(e) => setRuntime(parseInt(e.target.value || '0', 10))} />
          </div>
          <div>
            <div style={{ fontWeight: 700, marginBottom: 6 }}>Genre</div>
            <input value={genre} onChange={(e) => setGenre(e.target.value)} />
          </div>
          <div>
            <div style={{ fontWeight: 700, marginBottom: 6 }}>Rating</div>
            <input value={rating} onChange={(e) => setRating(e.target.value)} />
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <div className="muted" style={{ fontSize: 12 }}>ID: {movie.id}</div>
          <button
            disabled={!token}
            onClick={async () => {
              if (!token) return
              await apiPost(`/admin/movies/${movie.id}`, {}, token, 'DELETE')
              await onChanged()
            }}
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  )
}

