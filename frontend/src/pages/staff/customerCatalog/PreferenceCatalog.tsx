import { useQuery } from '@tanstack/react-query'
import { preferenceDefinitionsQuery } from '../../../api/queries'
import type { CustomerPreferenceDefinition } from '../../../api/types'
import { useCrmScope } from '../../../state/useCrmScope'
import { useT } from '../../../state/useT'
import { EMPTY_PREFERENCE, preferenceBody, preferenceValues, useDefinitionForm, useSaveDefinition } from './definitionForm'
import { CreateDefinitionCard, DefinitionRow, ValueTypeFields } from './fields'

export function PreferenceCatalog() {
  const t = useT()
  const { prefix, token } = useCrmScope()
  const definitionsQ = useQuery(preferenceDefinitionsQuery(prefix, token))

  return (
    <div className="space-y-4">
      <CreatePreference />
      {definitionsQ.isLoading ? <div className="text-sm text-rose-800/80">{t('common.loading')}</div> : null}
      <div className="space-y-3">
        {(definitionsQ.data ?? []).map((definition) => (
          <PreferenceRow key={definition.id} definition={definition} />
        ))}
      </div>
    </div>
  )
}

function CreatePreference() {
  const t = useT()
  const form = useDefinitionForm(EMPTY_PREFERENCE)
  const create = useSaveDefinition('customer-preference-definitions', { onSaved: form.reset })
  return (
    <CreateDefinitionCard
      title={t('customerCatalog.addPreference')}
      values={form.values}
      onChange={form.onChange}
      pending={create.isPending}
      onCreate={() => create.mutate(preferenceBody(form.values))}
    >
      <ValueTypeFields values={form.values} onChange={form.onChange} />
    </CreateDefinitionCard>
  )
}

function PreferenceRow({ definition }: { definition: CustomerPreferenceDefinition }) {
  const { isAdmin } = useCrmScope()
  const form = useDefinitionForm(preferenceValues(definition))
  const save = useSaveDefinition('customer-preference-definitions', { id: definition.id })
  const disabled = !isAdmin && definition.scope !== 'branch'
  return (
    <DefinitionRow
      values={form.values}
      onChange={form.onChange}
      disabled={disabled}
      pending={save.isPending}
      onSave={() => save.mutate({ ...preferenceBody(form.values), is_active: form.values.isActive })}
    >
      <ValueTypeFields values={form.values} onChange={form.onChange} disabled={disabled} />
    </DefinitionRow>
  )
}
