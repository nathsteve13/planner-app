#!/usr/bin/env bash
# Starts a simulated phone, installs one APK, taps every tab, finishes a first task, starts the app again
# and finishes a habit from the widget.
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

wait_for Today
adb exec-out screencap -p >shots/today.png
for tab in "milestones 30" "evaluate 70" "gym 90"; do
    set -- $tab
    adb shell input tap $((width * $2 / 100)) $((height * 93 / 100))
    sleep 1
    adb exec-out screencap -p >"shots/$1.png"
done

tap Today
tap "Create my first project"
type_in "Name" "Learn to cook"
type_in "Finished when" "I can cook 10 meals"
scroll_and_tap "Create project"
tap "Add task"
type_in "Task" "Cook soup"
scroll_and_tap "Save task"
# The message "Task saved" goes away after 4 seconds, which can be too short here. The list keeps the task.
wait_for "0 of 1 tasks done"
tap Today
tap "Pick for today"
tap "Cook soup"
adb exec-out screencap -p >shots/pick.png
tap Ready
tap "Finish Cook soup"
wait_for "See the finished project"
adb exec-out screencap -p >shots/finished.png

adb shell am force-stop "$id"
adb shell am start -W -n "$id/.MainActivity"
wait_for "Open the result of Cook soup"
adb exec-out screencap -p >shots/started-again.png

# Puts the widget on the home screen and finishes a habit from it, while the app is closed.
tap Add
tap "A small step for one project"
type_in "Task" "Learn 10 words"
tap "Fixed days"
scroll_and_tap "Save task"
tap Today
tap Menu
tap "Home screen widget"
tap Wide
sleep 2
adb exec-out screencap -p >shots/add-widget.png
tap_first "Add to home screen" "ADD TO HOME SCREEN" "Add automatically" "ADD AUTOMATICALLY"
sleep 2
adb shell input keyevent HOME
for _ in 1 2 3 4 5; do
    sleep 3
    adb shell am kill "$id"
    if ! adb shell pidof "$id" >/dev/null; then break; fi
done
if adb shell pidof "$id" >/dev/null; then echo "Note: Android did not close the app before the widget test."; fi
adb exec-out screencap -p >shots/widget.png
tap "Finish Learn 10 words"
first=$place
sleep 8
# The first tap tells the widget library the real size of the widget. If the drawing was a little off, the library
# draws it again and drops that tap, so it never finishes the wrong task. Then the task has moved, and a second tap
# must work. A tap that is lost while nothing moved is still a failure.
if place=$(find_on_screen "Finish Learn 10 words") && [[ $place != "$first" ]]; then
    echo "Note: the first tap only corrected the size of the widget: $first is now $place."
    tap "Finish Learn 10 words"
    sleep 8
fi
wait_for "Learn 10 words, done"
adb exec-out screencap -p >shots/widget-done.png
adb shell am start -W -n "$id/.MainActivity"
wait_for "Open the result of Learn 10 words"

if ! adb shell pidof "$id" >/dev/null || adb logcat -d -b crash | grep -q "$id" || adb logcat -d | grep "ANR in $id"; then
    adb logcat -d -b crash
    echo "FAILED: the app crashed." >&2
    exit 1
fi
echo "Every tab opened, a task was finished and kept, and the widget finished a habit."
