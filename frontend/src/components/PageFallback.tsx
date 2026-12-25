import { useT } from '../state/useT'

export function PageFallback() {
  const t = useT()
  return <div className="mx-auto w-full max-w-lg px-4 py-5 text-sm text-rose-800/80">{t('common.loading')}</div>
}
