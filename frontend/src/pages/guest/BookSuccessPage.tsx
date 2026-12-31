import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { apiFetch } from '../../api/client'
import type { Appointment } from '../../api/types'
import { Card } from '../../components/Card'
import { Page } from '../../components/Page'
import { appointmentStatusLabel, useT } from '../../state/useT'
import { formatDateTime } from '../../lib/dateTime'
import { formatMoney } from '../../lib/money'

export function BookSuccessPage() {
  const t = useT()
  const [sp] = useSearchParams()
  const bookingReference = sp.get('ref')
  const q = useQuery({
    queryKey: ['bookingSuccess', bookingReference],
    enabled: !!bookingReference,
    queryFn: () =>
      apiFetch<Appointment>(
        `/api/appointments/by-reference/${encodeURIComponent(bookingReference!)}`,
      ),
  })
  return (
    <Page title={t('guest.success.title')} subtitle={t('guest.success.subtitle')}>
      <Card className="border-emerald-100/90 bg-gradient-to-br from-emerald-50/90 to-rose-50/60">
        <div className="text-sm text-rose-950">
          {t('guest.success.appointmentId')}:{' '}
          <span className="font-semibold">{bookingReference ?? t('common.emDash')}</span>
        </div>
        {q.data ? (
          <div className="mt-3 space-y-1 text-xs text-rose-900/85">
            <div>
              {t('guest.success.status')}:{' '}
              <span className="font-semibold">{appointmentStatusLabel(t, q.data.status)}</span>
            </div>
            <div>
              {t('guest.success.time')}: {formatDateTime(q.data.start_time)}
            </div>
            <div>
              {t('guest.success.total')}: {formatMoney(q.data.price)} / {q.data.total_duration_minutes} {t('common.minutes')}
            </div>
            <div>
              {t('guest.success.procedures')}: {q.data.procedures.map((p) => p.name).join(', ')}
            </div>
          </div>
        ) : null}
        <div className="mt-2 text-xs text-rose-900/70">{t('guest.success.footer')}</div>
      </Card>
    </Page>
  )
}
