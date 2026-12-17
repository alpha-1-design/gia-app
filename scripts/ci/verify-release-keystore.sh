#!/usr/bin/env bash
set -euo pipefail

keystore="${1:?usage: verify-release-keystore.sh <keystore> <alias> <storepass> <expected-sha256>}"
alias_name="${2:?missing alias}"
storepass="${3:?missing store password}"
expected="${4:?missing expected SHA-256 fingerprint}"

normalize() {
  tr -d ': \r\n' | tr '[:lower:]' '[:upper:]'
}

if [ ! -s "$keystore" ]; then
  echo "::error::Release keystore is missing or empty: $keystore"
  exit 1
fi

if ! listing="$(keytool -J-Duser.language=en -list -v -keystore "$keystore" -alias "$alias_name" -storepass "$storepass" 2>&1)"; then
  echo "::error::keytool could not read alias '$alias_name' from the release keystore. The secret may be corrupt or use a different alias or password."
  exit 1
fi

actual="$(printf '%s\n' "$listing" | grep -m1 -E '^[[:space:]]*SHA256:' | sed -E 's/^[[:space:]]*SHA256:[[:space:]]*//' | normalize || true)"
wanted="$(printf '%s' "$expected" | normalize)"

if [ -z "$actual" ]; then
  echo "::error::Could not read a SHA-256 certificate fingerprint from the keystore."
  exit 1
fi

if [ "$actual" != "$wanted" ]; then
  echo "::error::Release keystore certificate does not match the pinned fingerprint. Android would refuse to install this build as an update over existing installs."
  echo "expected: $wanted"
  echo "actual:   $actual"
  exit 1
fi

echo "Release keystore matches the pinned signing certificate ($wanted)"
