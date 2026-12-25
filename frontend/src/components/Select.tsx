import type { SelectHTMLAttributes } from 'react'

export function Select({ className = '', ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={[
        'rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm disabled:opacity-60',
        'focus:outline-none focus:ring-2 focus:ring-rose-400/40',
        className,
      ].join(' ')}
    />
  )
}
