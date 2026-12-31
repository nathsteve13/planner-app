# Planner app

An offline planner that works like a game. React Native with Expo and TypeScript, for Android 10 and newer. The same code will become the iPhone app later.

- Product rules: `docs/rules.md`. Follow them exactly.
- Design: `design/planner-design.html` is the agreed design for the layout and the movement. The colours and letters are newer: black and white, in `src/ui/theme.ts`. Only the 3D pictures, the rewards and the widget have colour. Use the `match-the-design` skill for every new screen.
- Animations: every user action has one. `docs/animations.md` lists them, with the rules.

## Commands

- `npm run check` runs the type check, lint and all tests.
- `npm run pictures` saves a picture of every screen in `build/screens`.
- `npm run android` builds the test app in `android/app/build/outputs/apk/release`, one file for each kind of processor. The 32-bit file (`armeabi-v7a`) is the smallest and also works on most 64-bit phones.
- `scripts/check-apk.sh <apk>` checks size and permissions.

## Rules for the code

- Never add the INTERNET permission or a library that needs it.
- Rules of the game go in `src/core`, with a test for each example in `docs/rules.md`. `src/core` imports nothing from React or Expo.
- Only `src/data` talks to the database and to files.
- All text for the user is in `src/ui/words.ts`, in simple English.
- Use what works on Android and on iPhone. If only one of them can do something, say so in the pull request.
- Add a library only if React Native, Expo or what is already here cannot do the job. Say what it costs in KB.
- The widget (`src/widget`) is a picture that Android draws from our code, so it has no hooks and no animations. It works when the app is closed.
- `modules/reminders` is our own small Android code for reminders. The iPhone needs its own part later.
- Never change `android/` or `ios/` by hand. Expo makes them from `app.config.ts` and `plugins/`.
- Write a test for each user action, not for each function.

## Never commit

- Anyone's real plan, notes, backups or personal details. Use invented examples. Git keeps old versions, and this repository will become public.
- The real signing key. `plugins/test-key.jks` is a public key for the test app only.

## Pull requests

One small change at a time. The owner tries the test app first, and only the owner approves a merge.
