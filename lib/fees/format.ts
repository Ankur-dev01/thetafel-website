// Always two decimals ("€ 2,00"), unlike formatEuros which drops ",00": fee tables line up and read as money.
export function formatFeeEuros(cents: number, locale: 'nl' | 'en'): string {
  return new Intl.NumberFormat(locale === 'en' ? 'en-GB' : 'nl-NL', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100)
}
