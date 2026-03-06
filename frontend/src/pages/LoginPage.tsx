import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'

export function LoginPage() {
  const { login } = useAuth()
  const nav = useNavigate()
  const [email, setEmail] = useState('user@example.com')
  const [password, setPassword] = useState('user1234')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      await login(email, password)
      nav('/')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="card" style={{ maxWidth: 520, margin: '0 auto' }}>
      <div style={{ fontWeight: 900, fontSize: 20 }}>Login</div>
      <div className="muted" style={{ marginTop: 4 }}>
        Demo users: <code>user@example.com / user1234</code> or <code>admin@example.com / admin123</code>
      </div>
      <form onSubmit={submit} className="grid" style={{ marginTop: 12 }}>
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
          {loading ? 'Logging in…' : 'Login'}
        </button>
        <div className="muted">
          No account? <Link to="/register">Register</Link>
        </div>
      </form>
    </div>
  )
}

