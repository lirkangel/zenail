import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { branchesQuery } from '../../../api/queries'
import { Button } from '../../../components/Button'
import { Card } from '../../../components/Card'
import { Input } from '../../../components/Input'
import { Select } from '../../../components/Select'
import { useCrmScope } from '../../../state/useCrmScope'
import { useT } from '../../../state/useT'
import type { FieldProps, PreferenceValues, TagValues } from './definitionForm'

export function NameFields({ values, onChange, disabled }: FieldProps<TagValues>) {
  const t = useT()
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <Input
        disabled={disabled}
        value={values.name}
        onChange={(e) => onChange({ name: e.target.value })}
        placeholder={t('customerCatalog.name')}
      />
      <Input
        disabled={disabled}
        value={values.slug}
        onChange={(e) => onChange({ slug: e.target.value })}
        placeholder={t('customerCatalog.slug')}
      />
    </div>
  )
}

/** Global or single-branch scope. Only admins may change it. */
export function ScopeFields({ values, onChange }: FieldProps<TagValues>) {
  const t = useT()
  const { isAdmin } = useCrmScope()
  const branchesQ = useQuery(branchesQuery)
  return (
    <>
      <Select
        disabled={!isAdmin}
        value={values.scope}
        onChange={(e) => onChange({ scope: e.target.value as TagValues['scope'] })}
      >
        <option value="global">{t('customerCatalog.global')}</option>
        <option value="branch">{t('customerCatalog.branchLocal')}</option>
      </Select>
      {values.scope === 'branch' ? (
        <Select
          disabled={!isAdmin}
          value={values.branchId}
          onChange={(e) => onChange({ branchId: e.target.value })}
        >
          <option value="">{t('customerCatalog.selectBranch')}</option>
          {(branchesQ.data ?? []).map((branch) => (
            <option key={branch.id} value={branch.id}>
              {branch.name}
            </option>
          ))}
        </Select>
      ) : null}
    </>
  )
}

export function ValueTypeFields({ values, onChange, disabled }: FieldProps<PreferenceValues>) {
  const t = useT()
  return (
    <div className="mt-2 grid gap-2 sm:grid-cols-2">
      <Select
        className="w-full"
        disabled={disabled}
        value={values.valueType}
        onChange={(e) => onChange({ valueType: e.target.value as PreferenceValues['valueType'] })}
      >
        <option value="boolean">{t('customerCatalog.boolean')}</option>
        <option value="text">{t('customerCatalog.text')}</option>
        <option value="single_select">{t('customerCatalog.singleSelect')}</option>
      </Select>
      {values.valueType === 'single_select' ? (
        <Input
          disabled={disabled}
          value={values.optionsText}
          onChange={(e) => onChange({ optionsText: e.target.value })}
          placeholder={t('customerCatalog.options')}
        />
      ) : null}
    </div>
  )
}

/** Card for adding a definition. Fields specific to one kind go in as children. */
export function CreateDefinitionCard({
  title,
  values,
  onChange,
  pending,
  onCreate,
  children,
}: FieldProps<TagValues> & {
  title: string
  pending: boolean
  onCreate: () => void
  children?: ReactNode
}) {
  const t = useT()
  const { isAdmin } = useCrmScope()
  const missingBranch = isAdmin && values.scope === 'branch' && !values.branchId
  return (
    <Card>
      <div className="mb-3 text-sm font-semibold text-rose-950">{title}</div>
      <NameFields values={values} onChange={onChange} />
      {children}
      {isAdmin ? (
        <div className="mt-2 grid gap-2 sm:grid-cols-[140px_1fr]">
          <ScopeFields values={values} onChange={onChange} />
        </div>
      ) : null}
      <Button
        className="mt-3 w-full"
        disabled={pending || !values.name.trim() || !values.slug.trim() || missingBranch}
        type="button"
        onClick={onCreate}
      >
        {pending ? t('common.saving') : t('customerCatalog.create')}
      </Button>
    </Card>
  )
}

/** Editor row for an existing definition. Managers can only edit branch definitions. */
export function DefinitionRow({
  values,
  onChange,
  disabled,
  pending,
  onSave,
  children,
}: FieldProps<TagValues> & {
  pending: boolean
  onSave: () => void
  children?: ReactNode
}) {
  const t = useT()
  return (
    <div className="rounded-xl border border-rose-100 bg-white/85 p-3">
      <NameFields values={values} onChange={onChange} disabled={disabled} />
      {children}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <ScopeFields values={values} onChange={onChange} />
        <label className="flex items-center gap-2 text-xs text-rose-900/75">
          <input
            checked={values.isActive}
            onChange={(e) => onChange({ isActive: e.target.checked })}
            type="checkbox"
          />
          {t('customerCatalog.active')}
        </label>
      </div>
      <Button className="mt-3 w-full" disabled={disabled || pending} type="button" onClick={onSave}>
        {pending ? t('common.saving') : t('common.save')}
      </Button>
    </div>
  )
}
