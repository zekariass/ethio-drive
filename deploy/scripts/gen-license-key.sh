#!/usr/bin/env bash
# Creates the Ed25519 key pair that signs offline licence leases (CONTRACT section 6).
# Run it ONCE, anywhere with openssl (your PC's Git Bash works). Prints three things:
#   LICENSE_SIGNING_KEY_ID / LICENSE_SIGNING_PRIVATE_KEY -> deploy/backend.env   (SECRET)
#   EXPO_PUBLIC_LICENSE_PUBLIC_KEYS                       -> EAS production env / app build (public)
# Losing the private key means no old lease can be re-signed; keep a copy in a password manager.
set -euo pipefail

KID="${1:-k1}"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

openssl genpkey -algorithm ed25519 -out "$TMP/key.pem"
PRIV="$(openssl pkey -in "$TMP/key.pem" -outform DER | base64 | tr -d '\n')"
# The last 32 bytes of the DER public key are the raw Ed25519 key; the app wants base64url without padding.
PUB="$(openssl pkey -in "$TMP/key.pem" -pubout -outform DER | tail -c 32 | base64 | tr -d '\n=' | tr '+/' '-_')"

echo "# ---- deploy/backend.env (SECRET) ----"
echo "LICENSE_SIGNING_KEY_ID=$KID"
echo "LICENSE_SIGNING_PRIVATE_KEY=$PRIV"
echo "LICENSE_SIGNING_PUBLIC_KEY=$PUB"
echo
echo "# ---- mobile app build (public) ----"
echo "EXPO_PUBLIC_LICENSE_PUBLIC_KEYS='[{\"keyId\":\"$KID\",\"publicKey\":\"$PUB\"}]'"
