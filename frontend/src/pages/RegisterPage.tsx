import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'

export function RegisterPage() {
  const { register } = useAuth()
  const nav = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      await register(email, password, name)
      nav('/')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="card" style={{ maxWidth: 520, margin: '0 auto' }}>
      <div style={{ fontWeight: 900, fontSize: 20 }}>Register</div>
      <form onSubmit={submit} className="grid" style={{ marginTop: 12 }}>
        <div>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>Name</div>
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>Email</div>
          <input value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>Password</div>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {error && <div style={{ color: '#b91c1c' }}>Error: {error}</div>}
        <button className="primary" disabled={loading}>
          {loading ? 'Creating…' : 'Create account'}
        </button>
        <div className="muted">
          Already have an account? <Link to="/login">Login</Link>
        </div>
      </form>
    </div>
  )
}

