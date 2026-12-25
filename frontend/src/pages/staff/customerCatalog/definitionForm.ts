import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { apiFetch } from '../../../api/client'
import type { CustomerPreferenceDefinition, CustomerTagDefinition } from '../../../api/types'
import { useCrmScope } from '../../../state/useCrmScope'

export type TagValues = {
  name: string
  slug: string
  scope: 'global' | 'branch'
  branchId: string
  isActive: boolean
}

export type PreferenceValues = TagValues & {
  valueType: CustomerPreferenceDefinition['value_type']
  optionsText: string
}

/** What the shared field components need, whichever kind of definition is edited. */
export type FieldProps<V> = {
  values: V
  onChange: (patch: Partial<V>) => void
  disabled?: boolean
}

export const EMPTY_TAG: TagValues = { name: '', slug: '', scope: 'global', branchId: '', isActive: true }
export const EMPTY_PREFERENCE: PreferenceValues = { ...EMPTY_TAG, valueType: 'boolean', optionsText: '' }

export function tagValues(definition: CustomerTagDefinition): TagValues {
  return {
    name: definition.name,
    slug: definition.slug,
    scope: definition.scope,
    branchId: definition.branch_id ? String(definition.branch_id) : '',
    isActive: definition.is_active,
  }
}

export function preferenceValues(definition: CustomerPreferenceDefinition): PreferenceValues {
  return {
    ...tagValues(definition),
    valueType: definition.value_type,
    optionsText: (definition.options_json ?? []).join(', '),
  }
}

export function tagBody(values: TagValues) {
  return {
    name: values.name,
    slug: values.slug,
    scope: values.scope,
    branch_id: values.scope === 'branch' && values.branchId ? Number(values.branchId) : null,
  }
}

export function preferenceBody(values: PreferenceValues) {
  return {
    ...tagBody(values),
    value_type: values.valueType,
    options_json:
      values.valueType === 'single_select'
        ? values.optionsText
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean)
        : null,
  }
}

export function useDefinitionForm<V extends TagValues>(initial: V) {
  const [values, setValues] = useState(initial)
  return {
    values,
    onChange: (patch: Partial<V>) => setValues((current) => ({ ...current, ...patch })),
    reset: () => setValues(initial),
  }
}

type DefinitionKind = 'customer-tag-definitions' | 'customer-preference-definitions'

/** Creates a definition, or updates it when `id` is given, then refreshes the CRM data that shows it. */
export function useSaveDefinition(kind: DefinitionKind, options: { id?: number; onSaved?: () => void } = {}) {
  const { prefix, token } = useCrmScope()
  const qc = useQueryClient()
  const { id, onSaved } = options

  return useMutation({
    mutationFn: (body: object) =>
      apiFetch(`${prefix}/${kind}${id === undefined ? '' : `/${id}`}`, {
        method: id === undefined ? 'POST' : 'PATCH',
        token,
        body: JSON.stringify(body),
      }),
    onSuccess: async () => {
      onSaved?.()
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['customerTagDefinitions', prefix] }),
        qc.invalidateQueries({ queryKey: ['customerPreferenceDefinitions', prefix] }),
        qc.invalidateQueries({ queryKey: ['customerDetail'] }),
        qc.invalidateQueries({ queryKey: ['customers'] }),
      ])
    },
  })
}
