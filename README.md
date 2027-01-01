# Planner app

A free planner for Android, and later for iPhone, that works like a game. Every goal is a building, and every finished task makes it taller. It works fully offline and keeps all data on the phone.

**Status:** version 1.0.1 has every planned part. You can:

- plan milestones, projects, tasks and habits, and see them on a time line and as a city in 3D
- pick the tasks for tomorrow, choose the mood of the day, and finish tasks with a result
- record gym sessions with sets and weights, and see the level of each muscle on a 3D body
- write evaluation notes and do a weekly review
- import a plan from a JSON file ([how to write one](docs/plan-file.md)), and export or restore everything
- get reminders, and see today's tasks on the home screen

## Try the design

Open `design/planner-design.html` in a browser. All data in it is invented.

## Build it

You need Node 22. To build the Android app, you also need JDK 17 and the Android SDK, with `ANDROID_HOME` set.

```sh
npm ci
npm run check
npm run android
```

The last command makes the app with the public test key. `PLANNER=real` makes one with its own ID, which you sign with your own key. It is in `android/app/build/outputs/apk/release`, with one file for each kind of processor. `app-armeabi-v7a-release.apk` works on most phones, and `app-arm64-v8a-release.apk` on new phones that run only 64-bit apps. An iPhone app needs a Mac with Xcode, and nobody has tried it yet.

## Folders

| Folder | What is inside |
| --- | --- |
| `src/core` | Rules of the game, without any screen code |
| `src/data` | The SQLite database, export and restore |
| `src/ui` | Screens, animations and texts |
| `src/widget` | The home screen widget for Android |
| `src/reminders` | What a reminder says, and when |
| `modules/reminders` | The small Android part that shows reminders without internet |
| `plugins` | Settings for the Android app: size and signing |
| `design` | The playable design and its source |
| `docs` | Rules and decisions |

## Licence

MIT for the code. Fonts and the 3D body have their own licences, listed in [NOTICE](NOTICE).
