export const ENV = {
  API_BASE_URL: process.env.EXPO_PUBLIC_API_BASE_URL ?? "http://localhost:8085/api",
  ASSETS_BASE_URL: process.env.EXPO_PUBLIC_ASSETS_BASE_URL ?? "https://pub-43ad180d56534021a128961bc3812097.r2.dev",
  APP_ENV: process.env.EXPO_PUBLIC_APP_ENV ?? "development",

  // ── Offline first launch (M-2) ───────────────────────────────────────
  // Ethiopia is the only jurisdiction; this id is used until the server list
  // is reachable (then corrected in the background). V2 seed inserts ET first → 1.
  DEFAULT_JURISDICTION_ID: Number(process.env.EXPO_PUBLIC_DEFAULT_JURISDICTION_ID ?? 1),

  // ── Google Sign-In ───────────────────────────────────────────────────
  GOOGLE_WEB_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? "",
  GOOGLE_IOS_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? "",
  GOOGLE_ANDROID_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID ?? "",

  // ── Apple Sign-In ────────────────────────────────────────────────────
  // Apple Sign-In uses native capabilities via expo-apple-authentication;
  // no client-side service ID is required for the standard flow.
  APPLE_SERVICE_ID: process.env.EXPO_PUBLIC_APPLE_SERVICE_ID ?? "",

  // ── Sentry ───────────────────────────────────────────────────────
  SENTRY_DSN: process.env.EXPO_PUBLIC_SENTRY_DSN ?? "",
} as const;
