/**
 * Public keys that verify the offline lease (CONTRACT §6: compact JWS, alg EdDSA/Ed25519).
 *
 * HOW TO SET THE REAL KEY
 * 1. On the backend set LICENSE_SIGNING_PRIVATE_KEY (base64 PKCS#8) and
 *    LICENSE_SIGNING_KEY_ID. In the `dev` profile the backend generates a pair on
 *    first boot, writes ./.dev-license-key and logs the public key.
 * 2. Get the public key as base64url of the raw 32 bytes:
 *      curl <api>/api/v1/license/public-keys
 *    → [{ "keyId": "k1", "alg": "EdDSA", "publicKey": "<base64url raw 32 bytes>" }]
 * 3. Put it below (keep the previous key during a rotation so old leases still verify)
 *    or provide it at build time with EXPO_PUBLIC_LICENSE_PUBLIC_KEYS='[{"keyId":"k1","publicKey":"..."}]'.
 *
 * Public keys are not secrets. The app also refreshes this list from
 * /license/public-keys when online (only over https outside __DEV__).
 *
 * The placeholder below is NOT a valid server key: until it is replaced, no
 * lease verifies and every user runs on the free tier (status "none").
 */
export interface LicensePublicKey {
  keyId: string;
  /** base64url of the raw 32-byte Ed25519 public key */
  publicKey: string;
}

const PLACEHOLDER_KEY: LicensePublicKey = {
  keyId: "placeholder",
  publicKey: "REPLACE_WITH_BASE64URL_RAW_32_BYTE_ED25519_PUBLIC_KEY",
};

function fromEnv(): LicensePublicKey[] {
  const raw = process.env.EXPO_PUBLIC_LICENSE_PUBLIC_KEYS;
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as LicensePublicKey[];
    return Array.isArray(parsed) ? parsed.filter((k) => k && k.keyId && k.publicKey) : [];
  } catch {
    return [];
  }
}

/**
 * DEV ONLY: the public half of zey-drive-be/.dev-license-key (see
 * _handoff/dev-license-public-key.txt). It is included only in development builds
 * (__DEV__ or EXPO_PUBLIC_APP_ENV !== "production"), so it can never verify
 * leases in a store build. If the backend's dev key file is deleted, it generates
 * a new pair; update this value from GET /api/v1/license/public-keys.
 */
const DEV_KEY: LicensePublicKey = {
  keyId: "dev-3AZ0_BkdCz0",
  publicKey: "OfoW92HLvy-21CrF0kWgoq6QHeb96GGg--tlEpwdO-0",
};

const isDevBuild =
  (typeof __DEV__ !== "undefined" && __DEV__) || process.env.EXPO_PUBLIC_APP_ENV !== "production";

export const BUNDLED_LICENSE_KEYS: LicensePublicKey[] = [
  ...fromEnv(),
  ...(isDevBuild ? [DEV_KEY] : []),
  PLACEHOLDER_KEY,
];

/** Clock rollback tolerance (CONTRACT §6). */
export const CLOCK_SKEW_TOLERANCE_MS = 24 * 60 * 60 * 1000;

/** Renew the lease when online and it ends within this window, or is older than LEASE_REFRESH_AGE_MS. */
export const LEASE_RENEW_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
export const LEASE_REFRESH_AGE_MS = 12 * 60 * 60 * 1000;

/** Show the "offline access ends in N days" countdown below this many days. */
export const LEASE_WARNING_DAYS = 3;
