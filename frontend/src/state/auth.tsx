import { useQueryClient } from '@tanstack/react-query'
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { apiFetch } from '../api/client'
import type { LoginResponse, Me, StaffRole } from '../api/types'
import { AuthCtx, type AuthState } from './authContext'
import { useAuth } from './useAuth'

const TOKEN_KEY = 'zenail.token'
const ME_KEY = 'zenail.me'

function readStoredMe(): Me | null {
  const raw = localStorage.getItem(ME_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as Me
  } catch {
    localStorage.removeItem(ME_KEY)
    return null
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient()
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY))
  const [isReady, setIsReady] = useState(() => !token)
  const [me, setMe] = useState<Me | null>(readStoredMe)

  const clearSession = useCallback(() => {
    setToken(null)
    setMe(null)
    setIsReady(true)
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(ME_KEY)
  }, [])

  useEffect(() => {
    if (!token || isReady) return

    let cancelled = false

    apiFetch<Me>('/api/me', { token })
      .then((next) => {
        if (cancelled) return
        setMe(next)
        localStorage.setItem(ME_KEY, JSON.stringify(next))
      })
      .catch(() => {
        if (cancelled) return
        clearSession()
      })
      .finally(() => {
        if (cancelled) return
        setIsReady(true)
      })

    return () => {
      cancelled = true
    }
  }, [clearSession, isReady, token])

  const refreshMe = useCallback(async () => {
    if (!token) return
    const next = await apiFetch<Me>('/api/me', { token })
    setMe(next)
    localStorage.setItem(ME_KEY, JSON.stringify(next))
  }, [token])

  const login = useCallback(
    async (email: string, password: string) => {
      const resp = await apiFetch<LoginResponse>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      })
      const next = await apiFetch<Me>('/api/me', { token: resp.access_token })
      queryClient.clear()
      localStorage.setItem(TOKEN_KEY, resp.access_token)
      localStorage.setItem(ME_KEY, JSON.stringify(next))
      setToken(resp.access_token)
      setMe(next)
      setIsReady(true)
    },
    [queryClient],
  )

  // Cached queries are not keyed by user; the next login must not see them.
  const logout = useCallback(() => {
    clearSession()
    queryClient.clear()
  }, [clearSession, queryClient])

  const value = useMemo<AuthState>(
    () => ({ isReady, token, me, login, logout, refreshMe }),
    [isReady, token, me, login, logout, refreshMe],
  )

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>
}

export function RequireStaff({ children }: { children: React.ReactNode }) {
  const { isReady, token } = useAuth()
  const loc = useLocation()
  if (!isReady) return null
  if (!token) return <Navigate to="/staff/login" replace state={{ from: loc.pathname }} />
  return <>{children}</>
}

export function RequireRole({ roles }: { roles: StaffRole[] }) {
  const { isReady, me } = useAuth()
  if (!isReady || !me) return null
  if (!roles.includes(me.role)) return <Navigate to="/staff" replace />
  return <Outlet />
}
