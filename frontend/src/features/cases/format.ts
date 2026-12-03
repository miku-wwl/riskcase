export function formatDate(
  value: Date | string | undefined | null,
  locale: string = 'en'
) {
  if (!value) return '—'
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat(locale === 'zh' ? 'zh-CN' : 'en-NZ', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(date)
}

export function formatMoney(
  amount: number,
  currency: string,
  locale: string = 'en'
) {
  try {
    return new Intl.NumberFormat(locale === 'zh' ? 'zh-CN' : 'en-NZ', {
      style: 'currency',
      currency,
    }).format(amount)
  } catch {
    return [amount, currency].join(' ')
  }
}
