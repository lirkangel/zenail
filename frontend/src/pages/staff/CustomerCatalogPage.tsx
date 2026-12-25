import { useState } from 'react'
import { Page } from '../../components/Page'
import { useT } from '../../state/useT'
import { PreferenceCatalog } from './customerCatalog/PreferenceCatalog'
import { TagCatalog } from './customerCatalog/TagCatalog'

const TABS = [
  { mode: 'tags', label: 'customerCatalog.tags' },
  { mode: 'preferences', label: 'customerCatalog.preferences' },
] as const

export function CustomerCatalogPage() {
  const t = useT()
  const [mode, setMode] = useState<(typeof TABS)[number]['mode']>('tags')

  return (
    <Page title={t('customerCatalog.title')} subtitle={t('customerCatalog.subtitle')}>
      <div className="mb-4 grid grid-cols-2 gap-2">
        {TABS.map((tab) => (
          <button
            key={tab.mode}
            type="button"
            className={[
              'rounded-xl border px-3 py-2 text-sm font-medium',
              mode === tab.mode
                ? 'border-rose-300 bg-white text-rose-950 shadow-sm'
                : 'border-rose-100 bg-white/70 text-rose-900/60',
            ].join(' ')}
            onClick={() => setMode(tab.mode)}
          >
            {t(tab.label)}
          </button>
        ))}
      </div>

      {mode === 'tags' ? <TagCatalog /> : <PreferenceCatalog />}
    </Page>
  )
}
