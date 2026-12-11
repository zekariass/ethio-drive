import * as Crypto from "expo-crypto";

/** RFC 4122 v4 UUID from the platform CSPRNG. */
export function uuid(): string {
  return Crypto.randomUUID();
}

/** Uniform random integer in [0, max) from the platform CSPRNG (CONTRACT §5 step 3). */
export function secureRandomInt(max: number): number {
  if (max <= 1) return 0;
  const buf = new Uint32Array(1);
  // Rejection sampling avoids modulo bias.
  const limit = Math.floor(0x100000000 / max) * max;
  for (;;) {
    Crypto.getRandomValues(buf);
    if (buf[0] < limit) return buf[0] % max;
  }
}
