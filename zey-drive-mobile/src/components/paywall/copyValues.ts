// What the Copy buttons on the payment screens put on the clipboard. No imports, so plain tests can use it.

/** Account and phone numbers as they should be pasted: no spaces or dashes. */
export function copyableNumber(value: string): string {
  return value.replace(/[\s-]+/g, "");
}

/** The amount as it is typed into Telebirr or a banking app: "1250" or "1250.50" (no grouping, no currency). */
export function plainAmount(amountMinor: number): string {
  const safe = Number.isFinite(amountMinor) ? Math.max(0, Math.round(amountMinor)) : 0;
  const cents = safe % 100;
  return cents === 0 ? String(Math.floor(safe / 100)) : `${Math.floor(safe / 100)}.${String(cents).padStart(2, "0")}`;
}
