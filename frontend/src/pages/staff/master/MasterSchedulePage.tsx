import { format, startOfDay } from 'date-fns'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { apiFetch } from '../../../api/client'
import type { Appointment } from '../../../api/types'
import {
  AppointmentCard,
  AppointmentClient,
  AppointmentProcedures,
  AppointmentTotal,
} from '../../../components/AppointmentCard'
import { DayNavigator } from '../../../components/DayNavigator'
import { Page } from '../../../components/Page'
import { useAuth } from '../../../state/useAuth'
import { useT } from '../../../state/useT'

export function MasterSchedulePage() {
  const t = useT()
  const { token } = useAuth()
  const [day, setDay] = useState(() => startOfDay(new Date()))
  const dayStr = format(day, 'yyyy-MM-dd')

  const q = useQuery({
    queryKey: ['masterAppointments', dayStr],
    queryFn: () =>
      apiFetch<Appointment[]>(`/api/master/appointments?date=${dayStr}`, {
        token,
      }),
  })

  return (
    <Page title={t('master.schedule.title')} subtitle={t('master.schedule.subtitle', { date: dayStr })}>
      <DayNavigator day={day} onChange={setDay} />

      {q.isLoading ? <div className="text-sm text-rose-800/80">{t('common.loading')}</div> : null}
      {q.isError ? <div className="text-sm text-rose-700">{t('master.schedule.error')}</div> : null}
      {q.data && q.data.length === 0 ? (
        <div className="text-sm text-rose-900/75">{t('master.schedule.empty')}</div>
      ) : null}

      <div className="space-y-3">
        {(q.data ?? []).map((a) => (
          <Link key={a.id} className="block" to={`/staff/appointments/${a.id}`}>
            <AppointmentCard appointment={a}>
              <AppointmentClient />
              <AppointmentProcedures />
              <AppointmentTotal />
            </AppointmentCard>
          </Link>
        ))}
      </div>
    </Page>
  )
}
