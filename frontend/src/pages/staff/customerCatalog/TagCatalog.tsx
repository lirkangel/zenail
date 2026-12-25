import { useQuery } from '@tanstack/react-query'
import { tagDefinitionsQuery } from '../../../api/queries'
import type { CustomerTagDefinition } from '../../../api/types'
import { useCrmScope } from '../../../state/useCrmScope'
import { useT } from '../../../state/useT'
import { EMPTY_TAG, tagBody, tagValues, useDefinitionForm, useSaveDefinition } from './definitionForm'
import { CreateDefinitionCard, DefinitionRow } from './fields'

export function TagCatalog() {
  const t = useT()
  const { prefix, token } = useCrmScope()
  const definitionsQ = useQuery(tagDefinitionsQuery(prefix, token))

  return (
    <div className="space-y-4">
      <CreateTag />
      {definitionsQ.isLoading ? <div className="text-sm text-rose-800/80">{t('common.loading')}</div> : null}
      <div className="space-y-3">
        {(definitionsQ.data ?? []).map((definition) => (
          <TagRow key={definition.id} definition={definition} />
        ))}
      </div>
    </div>
  )
}

function CreateTag() {
  const t = useT()
  const form = useDefinitionForm(EMPTY_TAG)
  const create = useSaveDefinition('customer-tag-definitions', { onSaved: form.reset })
  return (
    <CreateDefinitionCard
      title={t('customerCatalog.addTag')}
      values={form.values}
      onChange={form.onChange}
      pending={create.isPending}
      onCreate={() => create.mutate(tagBody(form.values))}
    />
  )
}

function TagRow({ definition }: { definition: CustomerTagDefinition }) {
  const { isAdmin } = useCrmScope()
  const form = useDefinitionForm(tagValues(definition))
  const save = useSaveDefinition('customer-tag-definitions', { id: definition.id })
  const disabled = !isAdmin && definition.scope !== 'branch'
  return (
    <DefinitionRow
      values={form.values}
      onChange={form.onChange}
      disabled={disabled}
      pending={save.isPending}
      onSave={() => save.mutate({ ...tagBody(form.values), is_active: form.values.isActive })}
    />
  )
}
