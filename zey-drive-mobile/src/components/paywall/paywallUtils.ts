import { ACCOUNT_DIGITS_FIELD, needsAccountDigits, receiptProblem, type ReceiptProblem } from "./receiptReference";
import type { TFunction } from "i18next";
import { CreditCard, ReceiptText, type LucideIcon } from "lucide-react-native";
import type {
  OnlinePaymentMethod,
  PaymentChannel,
  PaymentMethod,
  PaymentStatus,
  SubscriptionPackage,
  VerificationParam,
} from "@/types/billing";

/** A plan as `GET /v1/subscription-packages` returns it (CONTRACT §8). */
export type PaywallPackage = SubscriptionPackage;

// ── Money ─────────────────────────────────────────────────────────────

function groupThousands(int: string): string {
  return int.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** Formats an amount in minor units (santim) as "1,250" or "1,250.50". */
export function formatMinor(amountMinor: number): string {
  const safe = Number.isFinite(amountMinor) ? Math.max(0, Math.round(amountMinor)) : 0;
  const major = Math.floor(safe / 100);
  const cents = safe % 100;
  const whole = groupThousands(String(major));
  return cents === 0 ? whole : `${whole}.${String(cents).padStart(2, "0")}`;
}

/** "1,250 ብር" / "1,250 ETB". Non-ETB currencies keep their ISO code. */
export function formatPrice(amountMinor: number, currency: string | undefined, t: TFunction): string {
  const code = (currency ?? "ETB").toUpperCase();
  const label = code === "ETB" ? t("paywall.currency") : code;
  return `${formatMinor(amountMinor)} ${label}`;
}

// ── Package helpers ───────────────────────────────────────────────────

export interface PackagePricing {
  /** What the user pays now. */
  payMinor: number;
  /** Original price when a sale is running, else null. */
  originalMinor: number | null;
  /** ISO date the sale ends, if known. */
  saleEndsAt: string | null;
}

/**
 * Only the CONTRACT §8 field `salePriceMinor` counts as a sale, and only while
 * `saleEndsAt` is in the future (or absent). The legacy `saleType`/`saleValue`
 * pair is ignored on purpose: it is not what the server charges.
 */
export function getPricing(pkg: PaywallPackage): PackagePricing {
  const sale = pkg.salePriceMinor;
  const endsAt = pkg.saleEndsAt ?? null;
  const saleActive =
    typeof sale === "number" &&
    sale >= 0 &&
    sale < pkg.amountMinor &&
    (!endsAt || new Date(endsAt).getTime() > Date.now());
  return saleActive
    ? { payMinor: sale as number, originalMinor: pkg.amountMinor, saleEndsAt: endsAt }
    : { payMinor: pkg.amountMinor, originalMinor: null, saleEndsAt: null };
}

const PERIOD_KEYS: Record<string, string> = {
  "1_MONTH": "paywall.period.oneMonth",
  "3_MONTH": "paywall.period.threeMonths",
  "3_MONTHS": "paywall.period.threeMonths",
  "6_MONTH": "paywall.period.sixMonths",
  "6_MONTHS": "paywall.period.sixMonths",
  "1_YEAR": "paywall.period.oneYear",
  "12_MONTHS": "paywall.period.oneYear",
  LIFETIME: "paywall.period.lifetime",
};

/** Localised period ("6 months", "7 days"); falls back to the API's periodDisplay. */
export function periodLabel(pkg: PaywallPackage, t: TFunction): string {
  if (pkg.isLifetime) return t("paywall.period.lifetime");
  const days = /^(\d+)_DAY$/.exec(String(pkg.period ?? "").toUpperCase());
  if (days) {
    const n = Number(days[1]);
    return n === 1 ? t("paywall.period.oneDay") : t("paywall.period.days", { count: n });
  }
  const key = PERIOD_KEYS[String(pkg.period ?? "").toUpperCase()];
  return key ? t(key) : (pkg.periodDisplay ?? pkg.name);
}

const BADGE_KEYS: Record<string, string> = {
  BEST_VALUE: "paywall.badges.bestValue",
  POPULAR: "paywall.badges.popular",
  MOST_POPULAR: "paywall.badges.popular",
  RECOMMENDED: "paywall.badges.recommended",
};

/** Badge text: known codes are translated, free text from the admin is shown as is. */
export function badgeLabel(pkg: PaywallPackage, t: TFunction): string | null {
  const raw = pkg.badge?.trim();
  if (!raw) return null;
  const key = BADGE_KEYS[raw.toUpperCase().replace(/[\s-]+/g, "_")];
  return key ? t(key) : raw;
}

/** Packages in API order (or `sortOrder` when present). */
export function sortPackages(packages: PaywallPackage[]): PaywallPackage[] {
  return packages
    .map((p, i) => ({ p, i }))
    .sort((a, b) => (a.p.sortOrder ?? a.i) - (b.p.sortOrder ?? b.i) || a.i - b.i)
    .map(({ p }) => p);
}

/** Default selection: the badged package, else the first. */
export function defaultPackage(packages: PaywallPackage[]): PaywallPackage | null {
  return packages.find((p) => !!p.badge?.trim()) ?? packages[0] ?? null;
}

export function formatShortDate(iso: string, language: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return d.toLocaleDateString(language === "en" ? "en-GB" : language, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

// ── Payment options ───────────────────────────────────────────────────

/**
 * What the user picks under "Pay with" (each shown only when the server offers that mode):
 * - online: ArifPay hosted checkout (Telebirr, CBE Birr, cards… are chosen on the ArifPay page)
 * - verify: pay our account directly, then verify the receipt in the app (Veritas)
 */
export type PayOption = "online" | "verify";

/** Online payments always go through the ArifPay hosted checkout. */
export const ONLINE_CHECKOUT_METHOD: OnlinePaymentMethod = "ARIFPAY_CHECKOUT";

export function buildPayOptions(channels: PaymentChannel[]): PayOption[] {
  const options: PayOption[] = [];
  if (channels.some((c) => c.channel === "ONLINE_PAYMENT" && c.available !== false)) options.push("online");
  if (channels.some((c) => c.channel === "MANUAL_TRANSFER" && c.available !== false)) options.push("verify");
  return options;
}

export function payOptionIcon(option: PayOption): LucideIcon {
  return option === "online" ? CreditCard : ReceiptText;
}

export function payOptionTitle(option: PayOption, t: TFunction): string {
  return t(`paywall.option.${option}.title`);
}

export function payOptionDescription(option: PayOption, t: TFunction): string {
  return t(`paywall.option.${option}.desc`);
}

/**
 * Ethiopian mobile number → local form "09XXXXXXXX" / "07XXXXXXXX" (accepted by the
 * server). Accepts 09…, 9…, 2519…, +251 9… with spaces or dashes. Null when invalid.
 */
export function normalizeEthiopianPhone(raw: string): string | null {
  const digits = raw.replace(/[\s\-()]/g, "");
  const m = /^(?:\+?251|0)?([79]\d{8})$/.exec(digits);
  return m ? `0${m[1]}` : null;
}

// ── Payment status (GET /v1/billing/payments/{reference}) ─────────────

export type PaymentOutcome = "success" | "pending" | "review" | "failed" | "expired";

/**
 * The server reports lowercase `PaymentStatus` values (initiated, pending,
 * verification_pending, review_required, succeeded, failed, expired, refunded).
 * Gateway-style spellings (SUCCESS, COMPLETED, PAID, CANCELLED…) are mapped too,
 * in case a raw status ever leaks through. Unknown values keep polling.
 */
export function classifyPaymentStatus(status: PaymentStatus | string | null | undefined): PaymentOutcome {
  const s = String(status ?? "").toLowerCase();
  if (s === "succeeded" || s === "success" || s === "completed" || s === "paid") return "success";
  if (s === "review_required") return "review";
  if (s === "expired") return "expired";
  if (s === "failed" || s === "cancelled" || s === "canceled" || s === "refunded" || s === "rejected") return "failed";
  return "pending";
}

// ── Manual verification form ──────────────────────────────────────────

/** Pay-and-verify methods in the order the admin set (Backoffice → Payment methods). */
export function sortMethods(methods: PaymentMethod[]): PaymentMethod[] {
  return methods.slice().sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
}

function compilePattern(pattern: string): RegExp | null {
  try {
    return new RegExp(pattern);
  } catch {
    try {
      return new RegExp(pattern.replace(/\^|\$/g, ""));
    } catch {
      return null;
    }
  }
}

/** The fields to show: the CBE account digits appear only while an FT number is typed (then they are required). */
export function visibleParams(method: PaymentMethod | null, values: Record<string, string>): VerificationParam[] {
  const params = method?.verificationParams ?? [];
  if (params.length === 0 || method?.verificationRail !== "CBE") return params;
  return needsAccountDigits("CBE", values[params[0].name])
    ? params.map((p) => (p.name === ACCOUNT_DIGITS_FIELD ? { ...p, required: true } : p))
    : params.filter((p) => p.name !== ACCOUNT_DIGITS_FIELD);
}

/** The field a receipt problem belongs to, with its message. */
export function receiptError(problem: ReceiptProblem, params: VerificationParam[], t: TFunction): Record<string, string> {
  const name = problem === "account_digits_required" && params.some((p) => p.name === ACCOUNT_DIGITS_FIELD)
    ? ACCOUNT_DIGITS_FIELD
    : params[0].name;
  return { [name]: t(`paywall.receiptCheck.${problem}`) };
}

/**
 * Required, min/max length and pattern; returns one message per bad field. A receipt number of the wrong kind
 * (known methods only) gets its own message instead of a length rule.
 */
export function validateVerification(
  params: VerificationParam[],
  values: Record<string, string>,
  t: TFunction,
  rail?: string | null,
): Record<string, string> {
  const errors: Record<string, string> = {};
  if (params.length > 0 && (values[params[0].name] ?? "").trim()) {
    const problem = receiptProblem(rail, values[params[0].name], values[ACCOUNT_DIGITS_FIELD]);
    if (problem) return receiptError(problem, params, t);
  }
  for (const param of params) {
    const value = (values[param.name] ?? "").trim();
    const field = param.label;
    if (param.required && !value) {
      errors[param.name] = t("paywall.validation.required", { field });
      continue;
    }
    if (!value) continue;
    if (param.minLength && value.length < param.minLength) {
      errors[param.name] = t("paywall.validation.minLength", { field, min: param.minLength });
    } else if (param.maxLength && value.length > param.maxLength) {
      errors[param.name] = t("paywall.validation.maxLength", { field, max: param.maxLength });
    } else if (param.pattern) {
      const regex = compilePattern(param.pattern);
      if (regex && !regex.test(value)) errors[param.name] = t("paywall.validation.invalid", { field });
    }
  }
  return errors;
}

export function lengthHint(param: VerificationParam, t: TFunction): string | null {
  if (param.minLength && param.maxLength) {
    return t("paywall.fieldHint.range", { min: param.minLength, max: param.maxLength });
  }
  if (param.minLength) return t("paywall.fieldHint.min", { min: param.minLength });
  if (param.maxLength) return t("paywall.fieldHint.max", { max: param.maxLength });
  return null;
}
