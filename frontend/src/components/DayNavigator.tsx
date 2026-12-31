import { addDays } from 'date-fns'
import { formatDate } from '../lib/dateTime'
import { useT } from '../state/useT'

const stepClass =
  'rounded-xl border border-rose-200 bg-white/90 px-3 py-2 text-xs font-medium text-rose-800 shadow-sm disabled:opacity-40'

/** Previous / next day picker. Days before `minDay` cannot be reached. */
export function DayNavigator({
  day,
  minDay,
  onChange,
}: {
  day: Date
  minDay?: Date
  onChange: (day: Date) => void
}) {
  const t = useT()
  return (
    <div className="mb-3 flex gap-2">
      <button
        type="button"
        className={stepClass}
        disabled={minDay !== undefined && day <= minDay}
        onClick={() => onChange(addDays(day, -1))}
      >
        {t('common.prev')}
      </button>
      <div className="flex-1 rounded-xl border border-rose-200 bg-white/90 px-3 py-2 text-center text-xs font-medium text-rose-900 shadow-sm">
        {formatDate(day)}
      </div>
      <button type="button" className={stepClass} onClick={() => onChange(addDays(day, 1))}>
        {t('common.next')}
      </button>
    </div>
  )
}
