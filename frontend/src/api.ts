export const API_BASE = 'http://localhost:8000/api'

export type ApiError = {
  detail?: unknown
  message?: string
}

async function parseError(res: Response): Promise<never> {
  let body: unknown = undefined
  try {
    body = await res.json()
  } catch {
    // ignore
  }
  const err = new Error(`API ${res.status}`) as Error & { status?: number; body?: unknown }
  err.status = res.status
  err.body = body
  throw err
}

export async function apiGet<T>(path: string, token?: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  })
  if (!res.ok) return parseError(res)
  return res.json() as Promise<T>
}

export async function apiPost<T>(path: string, body: unknown, token?: string, method: 'POST' | 'PATCH' | 'DELETE' = 'POST'): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  })
  if (!res.ok) return parseError(res)
  return res.json() as Promise<T>
}

