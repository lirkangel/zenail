import type { Master } from '../api/types'
import { useT } from '../state/useT'

/** Optional choice before the services: one master, or anyone who is free. */
export function FavouriteMasterPicker({
  masters,
  value,
  onChange,
}: {
  masters: Master[]
  value: string | null
  onChange: (masterId: string | null) => void
}) {
  const t = useT()
  const options = [
    { id: null, label: t('guest.favourite.any') },
    ...masters.map((m) => ({ id: String(m.id), label: m.full_name })),
  ]

  return (
    <section className="mb-6" aria-labelledby="favourite-master">
      <h2 id="favourite-master" className="text-sm font-semibold text-rose-800">
        {t('guest.favourite.title')}{' '}
        <span className="font-normal text-rose-900/60">({t('common.optional')})</span>
      </h2>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option.id ?? 'any'}
            type="button"
            aria-pressed={value === option.id}
            className={[
              'min-h-10 rounded-full border px-4 py-2 text-sm font-medium transition',
              value === option.id
                ? 'border-rose-500 bg-rose-500 text-white'
                : 'border-rose-200 bg-white text-rose-900 hover:border-rose-300',
            ].join(' ')}
            onClick={() => onChange(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </section>
  )
}
