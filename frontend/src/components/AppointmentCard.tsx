import { createContext, use, type ReactNode } from 'react'
import type { Appointment } from '../api/types'
import { appointmentStatusLabel, useT } from '../state/useT'
import { Card } from './Card'
import { formatTime } from '../lib/dateTime'
import { formatMoney } from '../lib/money'

const AppointmentCtx = createContext<Appointment | null>(null)

function useAppointment(): Appointment {
  const appointment = use(AppointmentCtx)
  if (!appointment) throw new Error('AppointmentCard missing')
  return appointment
}

const statusClass: Record<Appointment['status'], string> = {
  canceled: 'font-medium text-rose-700',
  completed: 'font-medium text-emerald-700',
  scheduled: 'font-medium text-rose-900',
}

/** Card for one appointment. Compose it from the Appointment* parts below. */
export function AppointmentCard({ appointment, children }: { appointment: Appointment; children: ReactNode }) {
  return (
    <AppointmentCtx value={appointment}>
      <Card className="transition hover:border-rose-200 hover:shadow-studio">{children}</Card>
    </AppointmentCtx>
  )
}

export function AppointmentClient() {
  const appointment = useAppointment()
  return (
    <>
      <div className="flex items-baseline justify-between gap-3">
        <div className="text-sm font-semibold text-rose-950">{appointment.client_name}</div>
        <div className="text-xs text-rose-900/70">
          {formatTime(appointment.start_time)}
        </div>
      </div>
      <div className="mt-1 text-xs text-rose-900/70">{appointment.client_phone}</div>
    </>
  )
}

export function AppointmentMaster() {
  const t = useT()
  const appointment = useAppointment()
  return (
    <div className="mt-1 text-xs text-rose-900/70">
      {t('manager.clients.masterLine', { name: appointment.master_name ?? `#${appointment.master_id}` })}
    </div>
  )
}

export function AppointmentProcedures() {
  const t = useT()
  const appointment = useAppointment()
  return (
    <div className="mt-1 text-xs text-rose-900/70">
      {(appointment.procedures ?? []).map((p) => p.name).join(', ') ||
        t('common.procedureFallback', { id: appointment.procedure_id })}
    </div>
  )
}

export function AppointmentTotal() {
  const t = useT()
  const appointment = useAppointment()
  return (
    <div className="mt-1 flex items-center justify-between text-xs text-rose-900/70">
      <span>
        {formatMoney(appointment.price)} · {appointment.total_duration_minutes ?? t('common.emDash')} {t('common.minutes')}
      </span>
      <span className={statusClass[appointment.status]}>{appointmentStatusLabel(t, appointment.status)}</span>
    </div>
  )
}
