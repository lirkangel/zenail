import type { ReactNode } from 'react'

/** Warns a guest that the visit may run past closing time. */
export function LateFinishNotice({ children }: { children: ReactNode }) {
  return (
    <div
      role="status"
      className="mb-3 flex gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900"
    >
      <span aria-hidden="true">⚠️</span>
      <span>{children}</span>
    </div>
  )
}
