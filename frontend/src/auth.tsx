import React, { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { apiGet, apiPost } from './api'

export type User = { id: string; email: string; name: string; role: 'USER' | 'ADMIN' }

type AuthCtx = {
  token: string | null
  user: User | null
  login: (email: string, password: string) => Promise<void>
  register: (email: string, password: string, name: string) => Promise<void>
  logout: () => void
  refreshMe: () => Promise<void>
}

const Ctx = createContext<AuthCtx | null>(null)

const TOKEN_KEY = 'mb_token'

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY))
  const [user, setUser] = useState<User | null>(null)

  const refreshMe = async () => {
    if (!token) {
      setUser(null)
      return
    }
    const me = await apiGet<User>('/auth/me', token)
    setUser(me)
  }

  useEffect(() => {
    void refreshMe()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])

  const login = async (email: string, password: string) => {
    const res = await apiPost<{ access_token: string; token_type: string }>('/auth/login', { email, password })
    localStorage.setItem(TOKEN_KEY, res.access_token)
    setToken(res.access_token)
  }

  const register = async (email: string, password: string, name: string) => {
    await apiPost('/auth/register', { email, password, name })
    await login(email, password)
  }

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY)
    setToken(null)
    setUser(null)
  }

  const value = useMemo<AuthCtx>(() => ({ token, user, login, register, logout, refreshMe }), [token, user])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const v = useContext(Ctx)
  if (!v) throw new Error('AuthProvider missing')
  return v
}

