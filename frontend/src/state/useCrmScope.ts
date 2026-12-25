import { useAuth } from './useAuth'

/** Admins and managers use the same CRM screens against different API prefixes. */
export function useCrmScope() {
  const { me, token } = useAuth()
  const isAdmin = me?.role === 'admin'
  return { isAdmin, prefix: isAdmin ? '/api/admin' : '/api/manager', token }
}
