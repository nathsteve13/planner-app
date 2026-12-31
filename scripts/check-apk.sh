#!/usr/bin/env bash
# Checks one APK: no internet permission, and under the size limit.
# Usage: scripts/check-apk.sh path/to/app.apk
set -euo pipefail
apk=$1
# The code for 64-bit phones is bigger. React Native itself takes most of both.
limit_mb=24
[[ $apk == *64* ]] && limit_mb=30
sdk=${ANDROID_HOME:?Set ANDROID_HOME to the Android SDK folder}
aapt2=$(find "$sdk/build-tools" -name aapt2 | sort -V | tail -1)

permissions=$("$aapt2" dump permissions "$apk")
echo "$permissions"
if grep -q "android.permission.INTERNET" <<<"$permissions"; then
    echo "FAILED: the app asks for the internet. It must stay offline." >&2
    exit 1
fi

bytes=$(stat -c %s "$apk")
echo "Size: $((bytes / 1024)) KB, limit $limit_mb MB"
if ((bytes > limit_mb * 1024 * 1024)); then
    echo "FAILED: the app is over $limit_mb MB." >&2
    exit 1
fi
