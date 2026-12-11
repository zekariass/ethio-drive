import * as Sentry from "@sentry/react-native";
import { ENV } from "./env";

/**
 * Initialize Sentry crash reporting.
 * Must be called as early as possible (before App renders).
 * Skips initialization when DSN is not configured.
 */
export function initSentry(): void {
  if (!ENV.SENTRY_DSN) {
    if (__DEV__) {
      console.warn("[Sentry] DSN not configured — crash reporting disabled.");
    }
    return;
  }

  Sentry.init({
    dsn: ENV.SENTRY_DSN,
    environment: ENV.APP_ENV,
    enabled: !__DEV__,
    tracesSampleRate: 1.0,
    sendDefaultPii: false,
  });
}

export { Sentry };
