import { use } from 'react'
import { AuthCtx } from './authContext'

export function useAuth() {
  const ctx = use(AuthCtx)
  if (!ctx) throw new Error('AuthProvider missing')
  return ctx
}

