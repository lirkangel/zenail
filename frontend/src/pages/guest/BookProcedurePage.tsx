import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { branchMastersQuery, guestProceduresQuery } from '../../api/queries'
import type { Procedure } from '../../api/types'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { FavouriteMasterPicker } from '../../components/FavouriteMasterPicker'
import { Page } from '../../components/Page'
import { useT } from '../../state/useT'
import { formatMoney } from '../../lib/money'

// The order guests choose in: a base first, then extras. Other categories follow.
const categoryOrder = ['Móng tay', 'Móng chân', 'Nối & đắp móng', 'Trang trí', 'Tháo & sửa móng']

function groupByCategory(procedures: Procedure[], fallback: string) {
  const groups = new Map<string, Procedure[]>()
  for (const p of procedures) {
    const category = p.category?.trim() || fallback
    groups.set(category, [...(groups.get(category) ?? []), p])
  }
  const rank = (category: string) => {
    const i = categoryOrder.indexOf(category)
    return i === -1 ? categoryOrder.length : i
  }
  return [...groups]
    .map(([category, items]) => ({ category, items: [...items].sort((a, b) => Number(a.price) - Number(b.price)) }))
    .sort((a, b) => rank(a.category) - rank(b.category))
}

export function BookProcedurePage() {
  const t = useT()
  const [sp, setSp] = useSearchParams()
  const branchId = sp.get('branch')
  const favouriteMasterId = sp.get('master')
  const selectedIds = (sp.get('procedures') ?? sp.get('procedure') ?? '')
    .split(',')
    .map((value) => Number(value))
    .filter((value) => Number.isInteger(value) && value > 0)
  const q = useQuery(guestProceduresQuery(branchId, favouriteMasterId))
  const mastersQ = useQuery(branchMastersQuery(branchId))
  const selected = (q.data ?? []).filter((p) => selectedIds.includes(p.id))
  const totalPrice = selected.reduce((sum, p) => sum + Number(p.price), 0)
  const totalDuration = selected.reduce((sum, p) => sum + p.duration_minutes, 0)
  // Leave out services that are not on offer here, in the order they were chosen.
  const selectedProceduresParam = selectedIds.filter((id) => selected.some((p) => p.id === id)).join(',')

  const chooseFavourite = (masterId: string | null) => {
    const next = new URLSearchParams(sp)
    if (masterId) next.set('master', masterId)
    else next.delete('master')
    setSp(next, { replace: true })
  }

  const toggleProcedure = (procedureId: number) => {
    const nextIds = selectedIds.includes(procedureId)
      ? selectedIds.filter((id) => id !== procedureId)
      : [...selectedIds, procedureId]

    const next = new URLSearchParams(sp)
    next.delete('procedure')
    if (nextIds.length) {
      next.set('procedures', nextIds.join(','))
    } else {
      next.delete('procedures')
    }
    setSp(next, { replace: true })
  }

  return (
    <Page title={t('guest.procedure.title')} subtitle={t('guest.procedure.subtitle')}>
      {!branchId ? <div className="text-sm text-rose-700">{t('guest.procedure.missing')}</div> : null}
      {mastersQ.data?.length ? (
        <FavouriteMasterPicker masters={mastersQ.data} value={favouriteMasterId} onChange={chooseFavourite} />
      ) : null}
      {q.isLoading ? <div className="text-sm text-rose-800/80">{t('guest.procedure.loading')}</div> : null}
      {q.isError ? <div className="text-sm text-rose-700">{t('guest.procedure.error')}</div> : null}
      <div className="space-y-6">
        {groupByCategory(q.data ?? [], t('guest.procedure.categoryDefault')).map(({ category, items }) => (
          <section key={category}>
            <h2 className="mb-2 text-sm font-semibold text-rose-800">{category}</h2>
            <Card className="divide-y divide-rose-100 !p-0">
              {items.map((p) => {
                const isSelected = selectedIds.includes(p.id)
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={isSelected}
                    className={[
                      'flex w-full items-start gap-3 px-4 py-3 text-left transition first:rounded-t-2xl last:rounded-b-2xl',
                      isSelected ? 'bg-rose-50' : 'hover:bg-rose-50/60',
                    ].join(' ')}
                    onClick={() => toggleProcedure(p.id)}
                  >
                    <span
                      aria-hidden="true"
                      className={[
                        'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-xs font-bold',
                        isSelected ? 'border-rose-500 bg-rose-500 text-white' : 'border-rose-300',
                      ].join(' ')}
                    >
                      {isSelected ? '✓' : ''}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="text-sm font-semibold text-rose-950">{p.name}</span>
                        <span className="shrink-0 text-sm font-semibold text-rose-800">{formatMoney(p.price)}</span>
                      </span>
                      <span className="mt-0.5 block text-xs leading-5 text-rose-900/70">
                        {p.duration_minutes} {t('common.minutes')}
                        {p.description ? ` · ${p.description}` : ''}
                      </span>
                    </span>
                  </button>
                )
              })}
            </Card>
          </section>
        ))}
      </div>

      <div className="sticky bottom-0 mt-4 border-t border-rose-100/80 bg-gradient-to-t from-studio-cream/95 via-white/90 to-transparent py-3 backdrop-blur-sm">
        <Card>
          <div className="mb-3 flex items-center justify-between text-sm">
            <div>
              <div className="font-semibold text-rose-950">
                {t('guest.procedure.selectedCount', { count: selected.length })}
              </div>
              <div className="text-xs text-rose-900/70">
                {t('guest.procedure.totalDuration', { minutes: totalDuration })}
              </div>
            </div>
            <div className="font-semibold text-rose-800">{formatMoney(totalPrice)}</div>
          </div>
          <Link
            className={selected.length ? '' : 'pointer-events-none'}
            to={`/book/time?branch=${branchId}${favouriteMasterId ? `&master=${favouriteMasterId}` : ''}&procedures=${selectedProceduresParam}`}
          >
            <Button className="w-full" disabled={!selected.length} type="button">
              {t('guest.procedure.chooseTime')}
            </Button>
          </Link>
        </Card>
      </div>
    </Page>
  )
}
