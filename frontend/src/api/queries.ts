import { queryOptions } from '@tanstack/react-query'
import { apiFetch } from './client'
import type {
  Branch,
  CustomerPreferenceDefinition,
  CustomerTagDefinition,
  Master,
  Procedure,
} from './types'

/** Branches, masters and procedures rarely change; admin edits invalidate them. */
const REFERENCE_STALE_MS = 60_000

export const branchesQuery = queryOptions({
  queryKey: ['branches'],
  queryFn: () => apiFetch<Branch[]>('/api/branches'),
  staleTime: REFERENCE_STALE_MS,
})

export const branchMastersQuery = (branchId: string | null) =>
  queryOptions({
    queryKey: ['masters', branchId],
    enabled: !!branchId,
    queryFn: () => apiFetch<Master[]>(`/api/branches/${branchId}/masters`),
    staleTime: REFERENCE_STALE_MS,
  })

export const masterProceduresQuery = (masterId: string | null) =>
  queryOptions({
    queryKey: ['procedures', masterId],
    enabled: !!masterId,
    queryFn: () => apiFetch<Procedure[]>(`/api/masters/${masterId}/procedures`),
    staleTime: REFERENCE_STALE_MS,
  })

// Definitions stay always-fresh: saving a customer drops values whose definition is missing here.
export const tagDefinitionsQuery = (prefix: string, token: string | null) =>
  queryOptions({
    queryKey: ['customerTagDefinitions', prefix],
    enabled: !!token,
    queryFn: () => apiFetch<CustomerTagDefinition[]>(`${prefix}/customer-tag-definitions`, { token }),
  })

export const preferenceDefinitionsQuery = (prefix: string, token: string | null) =>
  queryOptions({
    queryKey: ['customerPreferenceDefinitions', prefix],
    enabled: !!token,
    queryFn: () =>
      apiFetch<CustomerPreferenceDefinition[]>(`${prefix}/customer-preference-definitions`, { token }),
  })
