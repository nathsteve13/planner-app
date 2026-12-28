#!/usr/bin/env bash
# Starts a simulated phone, installs one APK, opens it, taps every tab and fails if it crashes.
# Usage: scripts/try-on-emulator.sh path/to/app.apk application.id android-level
set -euo pipefail
apk=$1
id=$2
level=$3
tools="$ANDROID_HOME/cmdline-tools/latest/bin"
image="system-images;android-$level;default;x86_64"
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
# Both tools must look for the simulated phone in the same folder.
export ANDROID_AVD_HOME="$PWD/build/avd"
mkdir -p shots "$ANDROID_AVD_HOME"

# No answer is given to licence questions: the GitHub runner already has the accepted licences.
"$tools/sdkmanager" --install "$image" emulator platform-tools </dev/null >/dev/null
echo no | "$tools/avdmanager" create avd --force --name try --package "$image" --device pixel_5
emulator -avd try -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect >emulator.log 2>&1 &
emulator=$!
sleep 10
if ! kill -0 "$emulator" 2>/dev/null; then
    cat emulator.log
    echo "FAILED: the simulated phone stopped at once." >&2
    exit 1
fi

timeout 300 adb wait-for-device shell 'while [ "$(getprop sys.boot_completed)" != 1 ]; do sleep 2; done' || {
    tail -40 emulator.log
    echo "FAILED: the simulated phone did not start in 5 minutes." >&2
    exit 1
}
adb install "$apk"
adb logcat -c
adb shell am start -W -n "$id/app.planner.MainActivity"
sleep 4
adb exec-out screencap -p >shots/today.png

read -r width height < <(adb shell wm size | grep -oE '[0-9]+x[0-9]+' | tail -1 | tr 'x' ' ')
for tab in "milestones 30" "evaluate 70" "gym 90"; do
    set -- $tab
    adb shell input tap $((width * $2 / 100)) $((height * 93 / 100))
    sleep 1
    adb exec-out screencap -p >"shots/$1.png"
done

if ! adb shell pidof "$id" >/dev/null || adb logcat -d -b crash | grep -q "$id"; then
    adb logcat -d -b crash
    echo "FAILED: the app crashed." >&2
    exit 1
fi
echo "The app opened and every tab was tapped without a crash."
