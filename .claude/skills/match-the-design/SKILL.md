---
name: match-the-design
description: Compares an app screen with the agreed playable design. Use when building or changing any screen of the planner app.
---

# Match the design

The agreed design is `design/planner-design.html`. The app should look and behave like it, except where Android has its own way, such as the Back button.

1. Open the design in a browser at 390 × 844 and go to the same screen. Take a picture in light and in dark. The menu can jump to special moments, such as a bad day.
2. Read the exact colours, sizes and corners in `design/source/style.css`. Read the texts in `design/source/app.js`. CSS `px` is `dp` for shapes and `sp` for text.
3. Build the screen with the theme in `app/src/main/java/app/planner/ui/Theme.kt`. Add a missing colour there, never in a screen.
4. Add the screen to the picture tests, in light, dark, and on a 360 × 640 phone with text at 1.5 times the size. Run `./gradlew test` and open `app/build/screens`.
5. Compare the two pictures side by side. Check in this order: order of the content, text, spacing, colour, corners.
6. Do each action in the design and in the app, and compare the movement with `docs/animations.md`. Then turn on *Remove animations* in Android and check that nothing moves.
7. At large text, nothing may be cut off or overlap. Every button is at least 44 dp high, and colour is never the only sign.

List each difference that you leave, with the reason, in the pull request.
