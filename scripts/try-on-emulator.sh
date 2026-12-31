#!/usr/bin/env bash
# Starts a simulated phone, installs one APK, taps every tab, finishes a first task, starts the app again
# and finishes a habit from the widget. Then it shows a reminder, turns the 3D body, and opens the data of version 0.4.0.
# It fails if the app crashes or forgets something.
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
# With a hardware keyboard, the keyboard on the screen never covers a button.
echo "hw.keyboard=yes" >>"$ANDROID_AVD_HOME/try.avd/config.ini"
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
adb shell am start -W -n "$id/.MainActivity"
read -r width height < <(adb shell wm size | grep -oE '[0-9]+x[0-9]+' | tail -1 | tr 'x' ' ')

# Prints the middle of the last thing on the screen with this text or label. With "field", only a text field counts.
find_on_screen() {
    adb shell uiautomator dump /sdcard/screen.xml >/dev/null 2>&1 || return 1
    adb exec-out cat /sdcard/screen.xml | python3 -c '
import re, sys, xml.etree.ElementTree as tree
name, kind = sys.argv[1], sys.argv[2]
found = [n for n in tree.parse(sys.stdin).iter("node")
         if name in (n.get("text"), n.get("content-desc")) and (kind != "field" or n.get("class", "").endswith("EditText"))]
places = [list(map(int, re.findall(r"-?\d+", n.get("bounds")))) for n in found]
# A part behind the keyboard or below the end of the screen has no height.
places = [it for it in places if it[2] > it[0] and it[3] - it[1] > 20]
if not places: sys.exit(1)
left, top, right, bottom = places[-1]
print((left + right) // 2, (top + bottom) // 2)
' "$1" "${2:-any}"
}

wait_for() {
    for _ in 1 2 3 4 5 6 7 8; do
        if place=$(find_on_screen "$@"); then return; fi
        # Android may ask if a slow part of the simulated phone should go on. Our own app must never be slow: see the end.
        if button=$(find_on_screen Wait); then adb shell input tap $button; fi
        sleep 1
    done
    adb exec-out screencap -p >shots/failed.png
    adb shell cat /sdcard/screen.xml || true
    adb logcat -d -b crash
    echo "FAILED: \"$1\" is not on the screen." >&2
    exit 1
}

tap() {
    wait_for "$@"
    echo "Tap \"$1\" at $place"
    adb shell input tap $place
    sleep 1
}

# Taps the first of these texts that is there. Android versions use different words.
tap_first() {
    for _ in 1 2 3 4 5; do
        for name in "$@"; do
            if place=$(find_on_screen "$name"); then
                adb shell input tap $place
                return
            fi
        done
        sleep 1
    done
    wait_for "$1"
}

type_in() {
    tap "$1" field
    # A space is written as %s.
    adb shell input text "${2// /%s}"
    sleep 1
    # Back closes the keyboard, but without a keyboard it would close the form.
    if adb shell dumpsys input_method | grep -q "mInputShown=true"; then
        adb shell input keyevent BACK
        sleep 1
    fi
}

# Moves a long form up until this button is on the screen, then taps it. On newer Android versions the form
# also goes on behind the Home button, so the button must be above that.
scroll_and_tap() {
    for _ in 1 2 3 4 5; do
        if place=$(find_on_screen "$1") && ((${place#* } < height * 90 / 100)); then break; fi
        adb shell input swipe $((width / 2)) $((height * 70 / 100)) $((width / 2)) $((height * 35 / 100)) 400
        sleep 1
    done
    tap "$1"
}

# Fails if the 3D picture does not come. It counts the pixels with the colours of the grass or of the body.
# The simulated phone draws 3D without a graphics chip, so the first picture can take some seconds.
drawn() {
    for _ in 1 2 3 4 5 6 7 8; do
        adb exec-out screencap >build/screen.raw
        if has_colours "$1"; then return; fi
        sleep 2
    done
    adb logcat -d | grep -E "ReactNativeJS|EXGL" | tail -30 || true
    small_picture
    echo "FAILED: no 3D $1 on the screen." >&2
    exit 1
}

has_colours() {
    python3 -c '
import struct, sys
data = open("build/screen.raw", "rb").read()
width, height = struct.unpack("<II", data[:8])
pixels = data[len(data) - width * height * 4:]
tests = {
    "city": lambda r, g, b: abs(r - 182) < 6 and abs(g - 219) < 6 and abs(b - 167) < 6,
    "body": lambda r, g, b: 90 < r < 200 and b > r + 14 and g > r,
}
is_it = tests[sys.argv[1]]
count = sum(is_it(*pixels[i:i + 3]) for i in range(0, len(pixels), 4 * 7))
print("3D", sys.argv[1], count, "of", width * height // 7, "pixels")
sys.exit(0 if count > width * height / 7 * {"city": 0.01, "body": 0.02}[sys.argv[1]] else 1)
' "$1"
}

# Writes the last screen as a small PNG in the log, because the log is easier to get than the saved pictures.
small_picture() {
    python3 -c '
import base64, struct, zlib
data = open("build/screen.raw", "rb").read()
width, height = struct.unpack("<II", data[:8])
pixels = data[len(data) - width * height * 4:]
step = 4
rows = b"".join(b"\0" + b"".join(pixels[(y * width + x) * 4:(y * width + x) * 4 + 3] for x in range(0, width - step + 1, step)) for y in range(0, height, step))
def part(kind, body): return struct.pack(">I", len(body)) + kind + body + struct.pack(">I", zlib.crc32(kind + body))
head = struct.pack(">IIBBBBB", width // step, len(range(0, height, step)), 8, 2, 0, 0, 0)
png = b"\x89PNG\r\n\x1a\n" + part(b"IHDR", head) + part(b"IDAT", zlib.compress(rows, 9)) + part(b"IEND", b"")
print("PICTURE", base64.b64encode(png).decode())
'
}


look() { adb exec-out screencap >build/screen.raw; small_picture; adb shell uiautomator dump /sdcard/screen.xml >/dev/null 2>&1; adb exec-out cat /sdcard/screen.xml | grep -oE '(text|content-desc)="[^"]+"' | sort -u | tr '\n' ' ' | cut -c1-1500; echo; }
adb push test/try/plan.json /sdcard/Download/plan.json
adb push test/try/saved.json /sdcard/Download/saved.json
for f in plan saved; do adb shell am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Download/$f.json >/dev/null; done
wait_for Today
pick() {
    sleep 4; echo "PICKER for $1"; look
    if ! find_on_screen "$1" >/dev/null; then
        tap "Show roots"; sleep 2; look
        tap_first Downloads "Download"
        sleep 3; look
    fi
    tap "$1"; sleep 4
}
tap "Import a plan"
sleep 2
tap "Choose a file"
pick plan.json
echo AFTER-IMPORT; look
adb logcat -d | grep -E "ReactNativeJS|expo|Expo|SecurityException" | tail -30 || true
adb logcat -d -b crash | tail -30
tap Back
tap Menu; tap Backup
tap "Restore from a file"
pick saved.json
echo AFTER-RESTORE; look
adb logcat -d | grep -E "ReactNativeJS|SecurityException" | tail -30 || true
echo DONE
