import { queryOptions } from '@tanstack/react-query'
import { apiFetch } from './client'
import type {
  Availability,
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

/** Masters who offer all the procedures (comma-separated ids) and are free at the start time. */
export const freeMastersQuery = (branchId: string | null, procedureIds: string, startTime: string | null) =>
  queryOptions({
    queryKey: ['masters', branchId, procedureIds, startTime],
    enabled: !!branchId && !!procedureIds && !!startTime,
    queryFn: () =>
      apiFetch<Master[]>(
        `/api/branches/${branchId}/masters?${new URLSearchParams({ procedure_ids: procedureIds, start_time: startTime! })}`,
      ),
  })

/** What the branch offers, or only what one master offers. */
export const guestProceduresQuery = (branchId: string | null, masterId: string | null) =>
  queryOptions({
    queryKey: ['procedures', branchId, masterId],
    enabled: !!branchId,
    queryFn: () =>
      apiFetch<Procedure[]>(masterId ? `/api/masters/${masterId}/procedures` : `/api/branches/${branchId}/procedures`),
    staleTime: REFERENCE_STALE_MS,
  })

/** Start times of one master, or of any master of the branch who offers all the procedures. */
export const guestAvailabilityQuery = (
  branchId: string | null,
  masterId: string | null,
  procedureIds: string,
  day: string,
) =>
  queryOptions({
    queryKey: ['availability', branchId, masterId, procedureIds, day],
    enabled: !!branchId && !!procedureIds,
    queryFn: () => {
      const params = new URLSearchParams({ procedure_ids: procedureIds, date: day })
      if (masterId) params.set('master_id', masterId)
      return apiFetch<Availability>(
        masterId ? `/api/availability?${params}` : `/api/branches/${branchId}/availability?${params}`,
      )
    },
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
