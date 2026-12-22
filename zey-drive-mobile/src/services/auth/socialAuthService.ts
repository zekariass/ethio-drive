import { Platform } from "react-native";
import { ENV } from "@/config";

// ── Lazy-loaded native module references ──────────────────────────────
// These modules contain native TurboModules that crash Expo Go on import.
// We load them lazily so the app starts normally and only fails when the
// user actually taps a social-auth button (with a clear error message).

let _GoogleSignin: typeof import("@react-native-google-signin/google-signin").GoogleSignin | null =
  null;
let _isSuccessResponse: typeof import("@react-native-google-signin/google-signin").isSuccessResponse | null =
  null;
let _AppleAuthentication: typeof import("expo-apple-authentication") | null =
  null;

function loadGoogleModule() {
  if (_GoogleSignin) return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require("@react-native-google-signin/google-signin");
    _GoogleSignin = mod.GoogleSignin;
    _isSuccessResponse = mod.isSuccessResponse;
  } catch {
    throw new Error("GOOGLE_SDK_UNAVAILABLE");
  }
}

function loadAppleModule() {
  if (_AppleAuthentication) return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    _AppleAuthentication = require("expo-apple-authentication");
  } catch {
    throw new Error("APPLE_SDK_UNAVAILABLE");
  }
}

// ── Configuration flag ────────────────────────────────────────────────
let _googleConfigured = false;

// ── Google Sign-In ────────────────────────────────────────────────────

/**
 * Check whether Google Sign-In is configured.
 * Returns true only when at least the web client ID is set in .env.
 */
export function isGoogleAuthConfigured(): boolean {
  return ENV.GOOGLE_WEB_CLIENT_ID.length > 0;
}

/**
 * Ensure GoogleSignin.configure() is called exactly once.
 * Must be called before any signIn/signInSilently call.
 */
function ensureGoogleConfigured(): void {
  if (_googleConfigured) return;

  loadGoogleModule();

  _GoogleSignin!.configure({
    webClientId: ENV.GOOGLE_WEB_CLIENT_ID,
    iosClientId:
      Platform.OS === "ios" && ENV.GOOGLE_IOS_CLIENT_ID
        ? ENV.GOOGLE_IOS_CLIENT_ID
        : undefined,
    offlineAccess: false,
  });
  _googleConfigured = true;
}

/**
 * Obtain a Google ID token using the native SDK.
 *
 * Flow:
 *  1. Check that the web client ID is set.
 *  2. Check Play Services (Android only).
 *  3. Call GoogleSignin.signIn() which shows the native modal.
 *  4. Extract and return the `idToken` from the success response.
 *
 * @throws {Error} GOOGLE_NOT_CONFIGURED — web client ID not set
 * @throws {Error} GOOGLE_SDK_UNAVAILABLE — native module not linked (Expo Go)
 * @throws {Error} GOOGLE_SIGN_IN_CANCELLED — user dismissed the modal
 * @throws {Error} GOOGLE_NO_ID_TOKEN — signIn succeeded but no idToken
 * @throws {Error} GOOGLE_SIGN_IN_FAILED — any other failure
 */
export async function getGoogleIdToken(): Promise<string> {
  if (!isGoogleAuthConfigured()) {
    throw new Error("GOOGLE_NOT_CONFIGURED");
  }

  ensureGoogleConfigured();

  try {
    // Android: ensure Google Play Services is available
    if (Platform.OS === "android") {
      await _GoogleSignin!.hasPlayServices({ showPlayServicesUpdateDialog: true });
    }

    // Sign out first so the account picker is always shown
    try { await _GoogleSignin!.signOut(); } catch {}

    const response = await _GoogleSignin!.signIn();

    if (_isSuccessResponse!(response)) {
      const idToken = response.data.idToken;
      if (!idToken) {
        throw new Error("GOOGLE_NO_ID_TOKEN");
      }
      return idToken;
    }

    // response.type === "cancelled"
    throw new Error("GOOGLE_SIGN_IN_CANCELLED");
  } catch (e) {
    throw wrapGoogleNativeError(e);
  }
}

/**
 * Keep our own error codes as they are. A failure from the native Google SDK
 * (for example code "10" DEVELOPER_ERROR when the app's SHA-1 is not registered)
 * becomes GOOGLE_NATIVE_ERROR with `detail` set, so the screen can show the real code.
 */
function wrapGoogleNativeError(e: unknown): Error {
  if (e instanceof Error && e.message.startsWith("GOOGLE_")) return e;
  const native = (e ?? {}) as { code?: unknown; message?: unknown };
  const code = native.code == null ? "" : String(native.code);
  if (code === "12501" || code === "SIGN_IN_CANCELLED") {
    return new Error("GOOGLE_SIGN_IN_CANCELLED");
  }
  const text = typeof native.message === "string" ? native.message : "";
  // First sentence only, e.g. "DEVELOPER_ERROR"; the SDK adds a long help link after a colon.
  const short = text.split(/[:\n]/)[0].trim().slice(0, 60);
  const detail = [code, short].filter(Boolean).join(" ");
  const err = new Error("GOOGLE_NATIVE_ERROR") as Error & { detail?: string };
  err.detail = detail || "unknown";
  return err;
}

/** The native error code and short text to show next to "Google sign-in failed", or null. */
export function googleFailureDetail(err: unknown): string | null {
  if (err instanceof Error && err.message === "GOOGLE_NATIVE_ERROR") {
    return (err as Error & { detail?: string }).detail ?? null;
  }
  return null;
}

// ── Apple Sign-In ─────────────────────────────────────────────────────

/**
 * Check whether Apple Sign-In is available on the current device.
 * Uses the native `isAvailableAsync()` check (iOS 13+).
 * Returns false immediately on non-iOS platforms.
 */
export async function isAppleAuthAvailable(): Promise<boolean> {
  if (Platform.OS !== "ios") return false;
  try {
    loadAppleModule();
    return _AppleAuthentication!.isAvailableAsync();
  } catch {
    return false;
  }
}

/**
 * Obtain an Apple identity token (JWT) using the native SDK.
 *
 * Flow:
 *  1. Check platform (iOS only).
 *  2. Load the native module lazily.
 *  3. Check availability via `isAvailableAsync()`.
 *  4. Call `signInAsync()` requesting FULL_NAME + EMAIL scopes.
 *  5. Extract and return the `identityToken` JWT.
 *
 * @throws {Error} APPLE_NOT_AVAILABLE — not iOS or unsupported device
 * @throws {Error} APPLE_SDK_UNAVAILABLE — native module not linked (Expo Go)
 * @throws {Error} APPLE_SIGN_IN_CANCELLED — user dismissed the modal
 * @throws {Error} APPLE_NO_IDENTITY_TOKEN — signIn succeeded but no JWT
 * @throws {Error} APPLE_SIGN_IN_FAILED — any other failure
 */
export async function getAppleIdToken(): Promise<string> {
  if (Platform.OS !== "ios") {
    throw new Error("APPLE_NOT_AVAILABLE");
  }

  loadAppleModule();
  const Apple = _AppleAuthentication!;

  const available = await Apple.isAvailableAsync();
  if (!available) {
    throw new Error("APPLE_NOT_AVAILABLE");
  }

  try {
    const credential = await Apple.signInAsync({
      requestedScopes: [
        Apple.AppleAuthenticationScope.FULL_NAME,
        Apple.AppleAuthenticationScope.EMAIL,
      ],
    });

    if (!credential.identityToken) {
      throw new Error("APPLE_NO_IDENTITY_TOKEN");
    }

    return credential.identityToken;
  } catch (err: unknown) {
    // User pressed Cancel in the Apple Sign-In modal
    if (
      err &&
      typeof err === "object" &&
      "code" in err &&
      (err as { code: string }).code === "ERR_REQUEST_CANCELED"
    ) {
      throw new Error("APPLE_SIGN_IN_CANCELLED");
    }
    // Re-throw known errors from above
    if (err instanceof Error && err.message.startsWith("APPLE_")) {
      throw err;
    }
    throw new Error("APPLE_SIGN_IN_FAILED");
  }
}
