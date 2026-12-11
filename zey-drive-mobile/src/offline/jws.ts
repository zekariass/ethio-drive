/**
 * Compact JWS (EdDSA / Ed25519) verification for the offline lease. Pure and
 * synchronous; no platform crypto needed (noble ed25519 + noble sha512).
 */
import * as ed from "@noble/ed25519";
import { sha512 } from "@noble/hashes/sha2.js";

// noble-ed25519 v3 needs a sha512 implementation for its sync API (see its README).
ed.hashes.sha512 = sha512;

const B64URL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const LOOKUP: Record<string, number> = {};
for (let i = 0; i < B64URL.length; i++) LOOKUP[B64URL[i]] = i;
LOOKUP["+"] = 62;
LOOKUP["/"] = 63;

/** base64url (or base64) → bytes. Throws on invalid characters. */
export function base64UrlToBytes(input: string): Uint8Array {
  const s = input.replace(/=+$/, "").replace(/\s+/g, "");
  const out = new Uint8Array(Math.floor((s.length * 3) / 4));
  let buffer = 0;
  let bits = 0;
  let o = 0;
  for (let i = 0; i < s.length; i++) {
    const v = LOOKUP[s[i]];
    if (v === undefined) throw new Error("invalid base64url");
    buffer = (buffer << 6) | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[o++] = (buffer >> bits) & 0xff;
    }
  }
  return out.slice(0, o);
}

export function utf8Encode(s: string): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < s.length; i++) {
    let c = s.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) {
      const d = s.charCodeAt(i + 1);
      if (d >= 0xdc00 && d <= 0xdfff) {
        c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00);
        i++;
      }
    }
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return new Uint8Array(out);
}

export function utf8Decode(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; ) {
    const b = bytes[i++];
    let c: number;
    if (b < 0x80) c = b;
    else if (b < 0xe0) c = ((b & 31) << 6) | (bytes[i++] & 63);
    else if (b < 0xf0) c = ((b & 15) << 12) | ((bytes[i++] & 63) << 6) | (bytes[i++] & 63);
    else c = ((b & 7) << 18) | ((bytes[i++] & 63) << 12) | ((bytes[i++] & 63) << 6) | (bytes[i++] & 63);
    s += String.fromCodePoint(c);
  }
  return s;
}

export interface ParsedJws<T> {
  header: { alg?: string; kid?: string; typ?: string };
  payload: T;
  signingInput: Uint8Array;
  signature: Uint8Array;
}

export function parseJws<T = unknown>(token: string): ParsedJws<T> {
  const parts = token.trim().split(".");
  if (parts.length !== 3) throw new Error("malformed JWS");
  const header = JSON.parse(utf8Decode(base64UrlToBytes(parts[0])));
  const payload = JSON.parse(utf8Decode(base64UrlToBytes(parts[1]))) as T;
  return {
    header,
    payload,
    signingInput: utf8Encode(`${parts[0]}.${parts[1]}`),
    signature: base64UrlToBytes(parts[2]),
  };
}

export type JwsKey = { keyId: string; publicKey: string };

/**
 * Verify an EdDSA compact JWS against the key named by `kid` (or every key
 * when the header has no kid). Returns the payload, or throws with a reason.
 */
export function verifyEdDsaJws<T = unknown>(token: string, keys: JwsKey[]): { payload: T; keyId: string } {
  const jws = parseJws<T>(token);
  if (jws.header.alg !== "EdDSA") throw new Error(`unsupported alg ${String(jws.header.alg)}`);
  if (jws.signature.length !== 64) throw new Error("bad signature length");
  const candidates = jws.header.kid ? keys.filter((k) => k.keyId === jws.header.kid) : keys;
  if (candidates.length === 0) throw new Error(`unknown key ${String(jws.header.kid)}`);
  for (const key of candidates) {
    let pub: Uint8Array;
    try {
      pub = base64UrlToBytes(key.publicKey);
    } catch {
      continue;
    }
    if (pub.length !== 32) continue;
    try {
      if (ed.verify(jws.signature, jws.signingInput, pub)) return { payload: jws.payload, keyId: key.keyId };
    } catch {
      // invalid point etc. → try next key
    }
  }
  throw new Error("signature invalid");
}
