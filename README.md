# Planner app

A free planner for Android, and later for iPhone, that works like a game. Every goal is a building, and every finished task makes it taller. It works fully offline and keeps all data on the phone.

**Status:** step 1 of 7. You can plan projects, tasks and habits, finish them with a result, and export or restore everything. You pick the tasks for tomorrow from one list, and a home screen widget shows the tasks of today.

## Try the design

Open `design/planner-design.html` in a browser. All data in it is invented.

## Build it

You need Node 22. To build the Android app, you also need JDK 17 and the Android SDK, with `ANDROID_HOME` set.

```sh
npm ci
npm run check
npm run android
```

The last command makes "Planner Test", which installs beside the real app. It is in `android/app/build/outputs/apk/release`, with one file for each kind of processor. `app-armeabi-v7a-release.apk` works on most phones, and `app-arm64-v8a-release.apk` on new phones that run only 64-bit apps. An iPhone app needs a Mac with Xcode, and nobody has tried it yet.

## Folders

| Folder | What is inside |
| --- | --- |
| `src/core` | Rules of the game, without any screen code |
| `src/data` | The SQLite database, export and restore |
| `src/ui` | Screens, animations and texts |
| `src/widget` | The home screen widget for Android |
| `plugins` | Settings for the Android app: size and signing |
| `design` | The playable design and its source |
| `docs` | Rules and decisions |

## Licence

MIT for the code. Fonts and the 3D body have their own licences, listed in [NOTICE](NOTICE).
