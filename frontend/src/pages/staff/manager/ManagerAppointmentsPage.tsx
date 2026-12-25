import { format, startOfDay } from 'date-fns'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '../../../api/client'
import type { Appointment, Master } from '../../../api/types'
import {
  AppointmentCard,
  AppointmentClient,
  AppointmentMaster,
  AppointmentProcedures,
  AppointmentTotal,
} from '../../../components/AppointmentCard'
import { Button } from '../../../components/Button'
import { CustomerCrmSummary } from '../../../components/CustomerCrmSummary'
import { Field } from '../../../components/Field'
import { Input } from '../../../components/Input'
import { DayNavigator } from '../../../components/DayNavigator'
import { Page } from '../../../components/Page'
import { Select } from '../../../components/Select'
import { toDateTimeLocal } from '../../../lib/dateTime'
import { useAuth } from '../../../state/useAuth'
import { useT } from '../../../state/useT'

export function ManagerAppointmentsPage() {
  const t = useT()
  const { token } = useAuth()
  const [day, setDay] = useState(() => startOfDay(new Date()))
  const dayStr = format(day, 'yyyy-MM-dd')
  const qc = useQueryClient()

  const q = useQuery({
    queryKey: ['managerAppointments', dayStr],
    queryFn: () =>
      apiFetch<Appointment[]>(`/api/manager/appointments?date=${dayStr}`, {
        token,
      }),
  })
  const mastersQ = useQuery({
    queryKey: ['managerMasters'],
    queryFn: () => apiFetch<Master[]>('/api/manager/masters', { token }),
  })

  const patch = useMutation({
    mutationFn: (args: { id: number; body: unknown }) =>
      apiFetch<Appointment>(`/api/manager/appointments/${args.id}`, {
        method: 'PATCH',
        token,
        body: JSON.stringify(args.body),
      }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['managerAppointments'] })
    },
  })

  return (
    <Page title={t('manager.clients.title')} subtitle={t('manager.clients.subtitle', { date: dayStr })}>
      <DayNavigator day={day} onChange={setDay} />

      {q.isLoading ? <div className="text-sm text-rose-800/80">{t('common.loading')}</div> : null}
      {q.isError ? <div className="text-sm text-rose-700">{t('manager.clients.error')}</div> : null}
      {q.data && q.data.length === 0 ? (
        <div className="text-sm text-rose-900/70">{t('manager.clients.empty')}</div>
      ) : null}

      <div className="space-y-3">
        {(q.data ?? []).map((a) => (
          <AppointmentRow
            key={a.id}
            appt={a}
            masters={mastersQ.data ?? []}
            pending={patch.isPending}
            onCancel={() => patch.mutate({ id: a.id, body: { status: 'canceled' } })}
            onSave={(body) => patch.mutate({ id: a.id, body })}
          />
        ))}
      </div>
    </Page>
  )
}

function AppointmentRow({
  appt,
  masters,
  pending,
  onCancel,
  onSave,
}: {
  appt: Appointment
  masters: Master[]
  pending: boolean
  onCancel: () => void
  onSave: (body: { start_time: string; master_id: number }) => void
}) {
  const t = useT()
  const [startValue, setStartValue] = useState(toDateTimeLocal(appt.start_time))
  const [masterId, setMasterId] = useState(appt.master_id.toString())
  return (
    <AppointmentCard appointment={appt}>
      <AppointmentClient />
      <AppointmentMaster />
      <AppointmentProcedures />
      <CustomerCrmSummary
        customer={appt.customer_summary}
        preferences={appt.customer_preferences}
        tags={appt.customer_tags}
      />
      <AppointmentTotal />

      <div className="mt-3 space-y-2">
        <Field label={t('manager.clients.newTime')}>
          <Input
            type="datetime-local"
            value={startValue}
            onChange={(e) => setStartValue(e.target.value)}
          />
        </Field>
        <Field label={t('manager.clients.assignedMaster')}>
          <Select
            className="w-full"
            value={masterId}
            onChange={(e) => setMasterId(e.target.value)}
          >
            {masters.map((m) => (
              <option key={m.id} value={m.id}>
                {m.full_name}
              </option>
            ))}
          </Select>
        </Field>
        <div className="flex gap-2">
          <Button
            className="flex-1"
            disabled={pending}
            type="button"
            onClick={() =>
              onSave({
                start_time: new Date(startValue).toISOString(),
                master_id: Number(masterId),
              })
            }
          >
            {t('manager.clients.saveChanges')}
          </Button>
          <Button
            variant="secondary"
            className="flex-1"
            disabled={pending || appt.status === 'canceled'}
            type="button"
            onClick={onCancel}
          >
            {t('common.cancel')}
          </Button>
        </div>
      </div>
    </AppointmentCard>
  )
}
