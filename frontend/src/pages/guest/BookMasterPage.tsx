import { useQuery } from '@tanstack/react-query'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { freeMastersQuery } from '../../api/queries'
import { Card } from '../../components/Card'
import { MasterAvatar } from '../../components/MasterAvatar'
import { Page } from '../../components/Page'
import { useT } from '../../state/useT'
import { formatDateTime } from '../../lib/dateTime'

/** Last choice before the contact details: who is free at the chosen time. */
export function BookMasterPage() {
  const t = useT()
  const [sp] = useSearchParams()
  const branchId = sp.get('branch')
  const procedureIds = sp.get('procedures') ?? ''
  const startTime = sp.get('start_time')
  const q = useQuery(freeMastersQuery(branchId, procedureIds, startTime))

  // Older links to this page carry no services or time yet.
  if (!branchId) return <Navigate to="/book/branch" replace />
  if (!procedureIds) return <Navigate to={`/book/procedure?branch=${branchId}`} replace />
  if (!startTime) return <Navigate to={`/book/time?branch=${branchId}&procedures=${procedureIds}`} replace />

  const confirmLink = (masterId: number) => {
    const next = new URLSearchParams(sp)
    next.set('master', String(masterId))
    return `/book/confirm?${next}`
  }

  return (
    <Page
      title={t('guest.master.title')}
      subtitle={t('guest.master.subtitle', { time: formatDateTime(startTime) })}
    >
      {q.isLoading ? <div className="text-sm text-rose-800/80">{t('guest.master.loading')}</div> : null}
      {q.isError ? <div className="text-sm text-rose-700">{t('guest.master.error')}</div> : null}
      {q.data?.length === 0 ? <div className="text-sm text-rose-900/75">{t('guest.master.none')}</div> : null}
      <div className="space-y-4">
        {(q.data ?? []).map((m) => (
          <Link key={m.id} to={confirmLink(m.id)} className="block">
            <Card className="flex items-center gap-4 p-5 transition hover:border-rose-300 hover:shadow-studio">
              <MasterAvatar masterId={m.id} />
              <div className="text-sm font-semibold text-rose-950">{m.full_name}</div>
            </Card>
          </Link>
        ))}
      </div>
    </Page>
  )
}
