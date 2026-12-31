import { format } from 'date-fns'

/** Format an ISO time as the local value a datetime-local input expects. */
export function toDateTimeLocal(value: string) {
  const date = new Date(value)
  const offsetMs = date.getTimezoneOffset() * 60_000
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16)
}

/** Dates and times shown to people use the Vietnamese order and a 24-hour clock. */
export const formatDate = (value: string | Date) => format(new Date(value), 'dd/MM/yyyy')
export const formatTime = (value: string | Date) => format(new Date(value), 'HH:mm')
export const formatDateTime = (value: string | Date) => format(new Date(value), 'HH:mm dd/MM/yyyy')
