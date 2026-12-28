# Planner app

An offline Android planner that works like a game. Kotlin, Jetpack Compose, minimum Android 10.

- Product rules: `docs/rules.md`. Follow them exactly.
- Design: `design/planner-design.html` is the agreed design. Colours and sizes are in `design/source/style.css`. Use the `match-the-design` skill for every new screen.
- Animations: every user action has one. `docs/animations.md` lists them, with the rules.

## Commands

- `./gradlew test lintDebug assembleTrial` runs all checks and builds the test app.
- `scripts/check-apk.sh app/build/outputs/apk/trial/app-trial.apk` checks size and permissions.

## Rules for the code

- Never add the INTERNET permission or a library that needs it.
- Rules of the game go in `core`, with a test for each example in `docs/rules.md`. `core` has no Android code.
- All text for the user is in `strings.xml`, in simple English.
- Add a library only if Android or Compose cannot do the job. Say what it costs in KB.
- Write a test for each user action, not for each function.

## Never commit

- Anyone's real plan, notes, backups or personal details. Use invented examples. Git keeps old versions, and this repository will become public.
- The real signing key. `app/test-key.jks` is a public key for the test app only.

## Pull requests

One small change at a time. The owner tries the test app first, and only the owner approves a merge.
