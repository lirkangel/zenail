import { useI18n } from '../state/useT'

export function LocaleToggle() {
  const { locale, setLocale } = useI18n()
  return (
    <button
      className="text-[11px] font-semibold uppercase tracking-[0.16em] text-rose-700 hover:text-rose-900"
      type="button"
      onClick={() => setLocale(locale === 'vi' ? 'en' : 'vi')}
    >
      {locale === 'vi' ? 'EN' : 'VI'}
    </button>
  )
}
