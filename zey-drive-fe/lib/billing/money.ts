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

/** The amount as a payer types it into a bank or Telebirr app: "1250" or "1250.50", no "Br", no commas. */
export function plainAmount(amountMinor: number | null | undefined): string {
  const minor = Number.isFinite(amountMinor) ? Math.max(0, Math.round(amountMinor as number)) : 0;
  const whole = Math.floor(minor / 100);
  const cents = minor % 100;
  return cents === 0 ? String(whole) : `${whole}.${String(cents).padStart(2, '0')}`;
}

/** An account or phone number as it should be pasted: spaces and dashes removed. */
export function copyableNumber(value: string): string {
  return value.replace(/[\s-]+/g, '');
}

/** Normalises an Ethiopian mobile number to 2519XXXXXXXX / 2517XXXXXXXX, or null if invalid. */
export function normalizeEthiopianPhone(input: string): string | null {
  const digits = input.replace(/[^\d]/g, '');
  const match = digits.match(/^(?:251|0)?([79]\d{8})$/);
  return match ? `251${match[1]}` : null;
}
