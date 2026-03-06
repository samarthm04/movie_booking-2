import React from 'react'
import { Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { useAuth } from './auth'
import { AdminMoviesPage } from './pages/AdminMoviesPage'
import { AdminDashboardPage } from './pages/AdminDashboardPage'
import { BookingsPage } from './pages/BookingsPage'
import { HomePage } from './pages/HomePage'
import { LoginPage } from './pages/LoginPage'
import { MoviePage } from './pages/MoviePage'
import { RegisterPage } from './pages/RegisterPage'
import { SeatsPage } from './pages/SeatsPage'

function Protected({ children }: { children: React.ReactElement }) {
  const { token } = useAuth()
  if (!token) return <Navigate to="/login" replace />
  return children
}

function AdminOnly({ children }: { children: React.ReactElement }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  if (user.role !== 'ADMIN') return <Navigate to="/" replace />
  return children
}

function NavBar() {
  const { user, logout } = useAuth()
  const nav = useNavigate()
  return (
    <div className="nav">
      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <Link to="/" style={{ fontWeight: 800 }}>Movie Booking</Link>
      </div>
      <div className="nav-links">
        <Link to="/">Movies</Link>
        {user && <Link to="/bookings">My bookings</Link>}
        {user?.role === 'ADMIN' && (
          <>
            <Link to="/admin">Admin dashboard</Link>
            <Link to="/admin/movies">Admin movies</Link>
          </>
        )}
        {!user ? (
          <>
            <Link to="/login">Login</Link>
            <Link to="/register">Register</Link>
          </>
        ) : (
          <button
            onClick={() => {
              logout()
              nav('/')
            }}
          >
            Logout ({user.email})
          </button>
        )}
      </div>
    </div>
  )
}

export default function App() {
  return (
    <>
      <NavBar />
      <div className="container">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/movies/:movieId" element={<MoviePage />} />
          <Route path="/showtimes/:showtimeId/seats" element={<Protected><SeatsPage /></Protected>} />
          <Route path="/bookings" element={<Protected><BookingsPage /></Protected>} />
          <Route path="/admin" element={<Protected><AdminOnly><AdminDashboardPage /></AdminOnly></Protected>} />
          <Route path="/admin/movies" element={<Protected><AdminOnly><AdminMoviesPage /></AdminOnly></Protected>} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </>
  )
}
