/** Formats ETB santim as "Br 1,250" (decimals only when needed). */
export function formatBirr(amountMinor: number | null | undefined, locale = 'am'): string {
  const value = (amountMinor ?? 0) / 100;
  const hasCents = Math.round(value * 100) % 100 !== 0;
  const number = new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'en-ET', {
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(value);
  return `Br ${number}`;
}

/** Normalises an Ethiopian mobile number to 2519XXXXXXXX / 2517XXXXXXXX, or null if invalid. */
export function normalizeEthiopianPhone(input: string): string | null {
  const digits = input.replace(/[^\d]/g, '');
  const match = digits.match(/^(?:251|0)?([79]\d{8})$/);
  return match ? `251${match[1]}` : null;
}
