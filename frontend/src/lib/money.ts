const vnd = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 })

/** Format an amount from the API (a decimal string) in đồng, for example "150.000 ₫". */
export function formatMoney(amount: string | number | null | undefined): string {
  if (amount === null || amount === undefined) return '—'
  const value = Number(amount)
  return Number.isFinite(value) ? vnd.format(value) : '—'
}
