import { format, startOfDay } from 'date-fns'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '../../../api/client'
import type { Appointment } from '../../../api/types'
import {
  AppointmentCard,
  AppointmentClient,
  AppointmentMaster,
  AppointmentProcedures,
  AppointmentTotal,
} from '../../../components/AppointmentCard'
import { Card } from '../../../components/Card'
import { DayNavigator } from '../../../components/DayNavigator'
import { Page } from '../../../components/Page'
import { useAuth } from '../../../state/useAuth'
import { useT } from '../../../state/useT'

export function ManagerDashboardPage() {
  const t = useT()
  const { token } = useAuth()
  const [day, setDay] = useState(() => startOfDay(new Date()))
  const dayStr = format(day, 'yyyy-MM-dd')

  const q = useQuery({
    queryKey: ['managerAppointments', dayStr],
    queryFn: () =>
      apiFetch<Appointment[]>(`/api/manager/appointments?date=${dayStr}`, {
        token,
      }),
  })

  const scheduled = (q.data ?? []).filter((a) => a.status === 'scheduled').length
  const completed = (q.data ?? []).filter((a) => a.status === 'completed').length
  const canceled = (q.data ?? []).filter((a) => a.status === 'canceled').length

  return (
    <Page title={t('manager.dashboard.title')} subtitle={t('manager.dashboard.subtitle', { date: dayStr })}>
      <DayNavigator day={day} onChange={setDay} />

      <Card className="border-amber-100/80 bg-gradient-to-r from-amber-50/80 to-rose-50/70">
        <div className="grid grid-cols-3 gap-3 text-center">
          <div>
            <div className="text-lg font-semibold text-rose-950">{scheduled}</div>
            <div className="text-xs text-rose-900/70">{t('manager.dashboard.scheduled')}</div>
          </div>
          <div>
            <div className="text-lg font-semibold text-rose-950">{completed}</div>
            <div className="text-xs text-rose-900/70">{t('manager.dashboard.completed')}</div>
          </div>
          <div>
            <div className="text-lg font-semibold text-rose-950">{canceled}</div>
            <div className="text-xs text-rose-900/70">{t('manager.dashboard.canceled')}</div>
          </div>
        </div>
      </Card>

      {q.isLoading ? <div className="mt-3 text-sm text-rose-800/80">{t('common.loading')}</div> : null}

      <div className="mt-3 space-y-3">
        {(q.data ?? []).map((a) => (
          <AppointmentCard key={a.id} appointment={a}>
            <AppointmentClient />
            <AppointmentMaster />
            <AppointmentProcedures />
            <AppointmentTotal />
          </AppointmentCard>
        ))}
      </div>
    </Page>
  )
}
