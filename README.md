# Planner app

A free Android planner that works like a game. Every goal is a building, and every finished task makes it taller. It works fully offline and keeps all data on the phone.

**Status:** step 1 of 7. You can plan projects, tasks and habits, finish them for progress and XP, and export or restore a backup. Milestones, notes, the gym and the 3D city come in later steps.

## Try the design

Open `design/planner-design.html` in a browser. All data in it is invented.

## Build it

You need JDK 21 and the Android SDK, with `ANDROID_HOME` set.

```sh
./gradlew test lintDebug assembleTrial
scripts/check-apk.sh app/build/outputs/apk/trial/app-trial.apk
```

`assembleTrial` makes "Planner Test", which installs beside the real app. The tests save pictures of the screens in `app/build/screens`.

## Folders

| Folder | What is inside |
| --- | --- |
| `app` | Screens, database and backup |
| `core` | Rules of the game, without Android code |
| `design` | The playable design and its source |
| `docs` | Rules and decisions |

## Licence

MIT for the code. Fonts, the 3D body and some skills have their own licences, listed in [NOTICE](NOTICE).
