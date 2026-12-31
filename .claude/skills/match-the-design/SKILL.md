---
name: match-the-design
description: Compares an app screen with the agreed playable design. Use when building or changing any screen of the planner app.
---

# Match the design

The agreed design is `design/planner-design.html`. The app should look and behave like it, except where the phone has its own way, such as the Back button of Android.

1. Open the design in a browser at 390 × 844 and go to the same screen. Take a picture in light and in dark. The menu can jump to special moments, such as a bad day.
2. Read the sizes and corners in `design/source/style.css`. The colours are newer than the design: black and white, in `src/ui/theme.ts`. Only the 3D pictures, the rewards and the widget have colour. Read the texts in `design/source/app.js`. CSS `px` is the same number in React Native.
3. Build the screen with the theme in `src/ui/theme.ts`. Add a missing colour there, never in a screen.
4. Add the screen to `test/pictures/take.js`, in light, dark, and on a 360 × 640 phone with text at 1.5 times the size. Run `npm run pictures` and open `build/screens`.
5. Compare the two pictures side by side. Check in this order: order of the content, text, spacing, colour, corners.
6. Do each action in the design and in the app, and compare the movement with `docs/animations.md`. Then turn on *Remove animations* in Android and check that nothing moves.
7. At large text, nothing may be cut off or overlap. Every button is at least 44 high, and colour is never the only sign.

List each difference that you leave, with the reason, in the pull request.
