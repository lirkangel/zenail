import type { ReactNode } from 'react'

/** A label tied to the input passed as children, with an optional error below it. */
export function Field({
  label,
  error,
  children,
}: {
  label: ReactNode
  error?: ReactNode
  children: ReactNode
}) {
  return (
    <div>
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-rose-900">{label}</span>
        {children}
      </label>
      {error ? <div className="mt-1 text-xs text-rose-600">{error}</div> : null}
    </div>
  )
}
