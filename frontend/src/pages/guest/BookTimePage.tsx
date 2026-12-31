import { format, startOfDay } from 'date-fns'
import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { apiFetch } from '../../api/client'
import type { Availability } from '../../api/types'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { DayNavigator } from '../../components/DayNavigator'
import { LateFinishNotice } from '../../components/LateFinishNotice'
import { Page } from '../../components/Page'
import { getGuestBookingDraft, saveGuestBookingDraft } from '../../state/booking'
import { useT } from '../../state/useT'
import { formatDate, formatTime } from '../../lib/dateTime'
import { formatMoney } from '../../lib/money'

export function BookTimePage() {
  const t = useT()
  const [sp, setSp] = useSearchParams()
  const nav = useNavigate()
  const branchId = sp.get('branch')
  const masterId = sp.get('master')
  const procedureIds = sp.get('procedures') ?? sp.get('procedure') ?? ''
  const dayParam = sp.get('day')
  const rememberedDraft = getGuestBookingDraft()

  const today = startOfDay(new Date())
  const [day, setDay] = useState(() => {
    const initialDay =
      dayParam ||
      (rememberedDraft &&
      rememberedDraft.branch_id === branchId &&
      rememberedDraft.master_id === masterId &&
      rememberedDraft.procedures === procedureIds
        ? rememberedDraft.day
        : null)
    if (!initialDay) return today
    const parsed = startOfDay(new Date(`${initialDay}T00:00:00`))
    return Number.isNaN(parsed.getTime()) ? today : parsed
  })
  const dayStr = useMemo(() => format(day, 'yyyy-MM-dd'), [day])
  const [chosenTime, setChosenTime] = useState(() =>
    rememberedDraft &&
    rememberedDraft.branch_id === branchId &&
    rememberedDraft.master_id === masterId &&
    rememberedDraft.procedures === procedureIds &&
    rememberedDraft.day === dayStr
      ? rememberedDraft.start_time ?? null
      : null,
  )

  const setSelectedDay = (nextDay: Date) => {
    setDay(nextDay)
    setChosenTime(null)
    const next = new URLSearchParams(sp)
    next.set('day', format(nextDay, 'yyyy-MM-dd'))
    setSp(next, { replace: true })
    if (branchId && masterId && procedureIds) {
      saveGuestBookingDraft({
        branch_id: branchId,
        master_id: masterId,
        procedures: procedureIds,
        day: format(nextDay, 'yyyy-MM-dd'),
        start_time: undefined,
      })
    }
  }

  const chooseTime = (slot: string) => {
    setChosenTime(slot)
    if (!branchId || !masterId || !procedureIds) return
    saveGuestBookingDraft({
      branch_id: branchId,
      master_id: masterId,
      procedures: procedureIds,
      day: dayStr,
      start_time: slot,
    })
  }

  const q = useQuery({
    queryKey: ['availability', masterId, procedureIds, dayStr],
    enabled: !!masterId && !!procedureIds,
    queryFn: () =>
      apiFetch<Availability>(
        `/api/availability?master_id=${masterId}&procedure_ids=${procedureIds}&date=${dayStr}`,
      ),
  })
  const lateSlots = q.data?.late_slots ?? []
  const slots = [...(q.data?.slots ?? []), ...lateSlots]
  // A remembered time may have been booked by someone else since.
  const selectedTime = chosenTime && slots.includes(chosenTime) ? chosenTime : null
  const runsLate = selectedTime !== null && lateSlots.includes(selectedTime)

  const goToConfirm = () => {
    if (!selectedTime) return
    nav(
      `/book/confirm?branch=${branchId}&master=${masterId}&procedures=${procedureIds}&day=${dayStr}&start_time=${encodeURIComponent(selectedTime)}${runsLate ? '&late=1' : ''}`,
    )
  }

  return (
    <Page title={t('guest.time.title')} subtitle={t('guest.time.subtitle')}>
      {!branchId || !masterId || !procedureIds ? (
        <div className="text-sm text-rose-700">{t('guest.time.missing')}</div>
      ) : null}

      <DayNavigator day={day} minDay={today} onChange={setSelectedDay} />

      {q.isLoading ? <div className="text-sm text-rose-800/80">{t('guest.time.loading')}</div> : null}
      {q.isError ? <div className="text-sm text-rose-700">{t('guest.time.error')}</div> : null}
      {q.data ? (
        <Card className="mb-3 border-amber-100/80 bg-gradient-to-r from-amber-50/90 to-rose-50/80">
          <div className="flex items-center justify-between text-sm">
            <span className="text-rose-900/80">{t('guest.time.selectedTotal')}</span>
            <span className="font-semibold text-rose-900">{formatMoney(q.data.total_price)}</span>
          </div>
          <div className="mt-1 text-xs text-rose-900/70">
            {t('guest.time.minutesTotal', { minutes: q.data.total_duration_minutes })}
          </div>
        </Card>
      ) : null}
      {q.data && slots.length === 0 ? (
        <div className="mb-3 text-sm text-rose-900/75">{t('guest.time.noSlots')}</div>
      ) : null}

      <div className="grid grid-cols-2 gap-3">
        {slots.map((slot) => (
          <button
            key={slot}
            type="button"
            className="block w-full"
            aria-pressed={selectedTime === slot}
            onClick={() => chooseTime(slot)}
          >
            <Card
              className={[
                'py-3 text-center transition hover:border-rose-300 hover:shadow-studio',
                selectedTime === slot
                  ? 'border-rose-400 ring-2 ring-rose-300/60 shadow-studio'
                  : '',
              ].join(' ')}
            >
              <div className="text-sm font-semibold text-rose-950">
                {formatTime(slot)}
              </div>
              {lateSlots.includes(slot) ? (
                <div className="mt-1 text-[11px] font-medium text-amber-700">{t('guest.time.lateTag')}</div>
              ) : null}
            </Card>
          </button>
        ))}
      </div>

      {slots.length ? (
        <div className="sticky bottom-0 mt-4 border-t border-rose-100/80 bg-gradient-to-t from-studio-cream/95 via-white/90 to-transparent py-3 backdrop-blur-sm">
          <Card>
            <div className="mb-3 text-sm font-semibold text-rose-950" aria-live="polite">
              {selectedTime
                ? t('guest.time.selected', { time: formatTime(selectedTime), day: formatDate(day) })
                : t('guest.time.noneSelected')}
            </div>
            {runsLate && q.data ? (
              <LateFinishNotice>
                {t('guest.time.lateNotice', {
                  close: q.data.close_time.slice(0, 5),
                  minutes: q.data.total_duration_minutes,
                })}
              </LateFinishNotice>
            ) : null}
            <Button className="w-full" disabled={!selectedTime} type="button" onClick={goToConfirm}>
              {t(runsLate ? 'guest.time.continueLate' : 'guest.time.continue')}
            </Button>
          </Card>
        </div>
      ) : null}
    </Page>
  )
}
