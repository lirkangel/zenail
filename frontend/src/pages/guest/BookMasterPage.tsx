import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { branchMastersQuery } from '../../api/queries'
import { Card } from '../../components/Card'
import { MasterAvatar } from '../../components/MasterAvatar'
import { Page } from '../../components/Page'
import { useT } from '../../state/useT'

export function BookMasterPage() {
  const t = useT()
  const [sp] = useSearchParams()
  const branchId = sp.get('branch')
  const q = useQuery(branchMastersQuery(branchId))

  return (
    <Page title={t('guest.master.title')} subtitle={t('guest.master.subtitle')}>
      {!branchId ? <div className="text-sm text-rose-700">{t('guest.master.missingBranch')}</div> : null}
      {q.isLoading ? <div className="text-sm text-rose-800/80">{t('guest.master.loading')}</div> : null}
      {q.isError ? <div className="text-sm text-rose-700">{t('guest.master.error')}</div> : null}
      <div className="space-y-4">
        {(q.data ?? []).map((m) => (
          <Link key={m.id} to={`/book/procedure?branch=${branchId}&master=${m.id}`} className="block">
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
