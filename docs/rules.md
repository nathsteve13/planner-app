# Rules of the app

These rules were agreed before the first code. Change them only when the owner decides so.

## Always

- **Offline.** No internet permission, login, server, ads or tracking.
- **Small.** The installed app stays under 20 MB. All 3D parts together stay under 2 MB, and one project type under 300 KB.
- **Safe data.** Data leaves the phone only when the user exports it. Android's own cloud backup is off.
- **Five tables:** milestones, projects, tasks, notes, settings. Details of one project type go into JSON, so a new type never changes the database.
- **Deleting is safe.** A deleted project can come back for 30 days. Then its texts are erased. Its numbers stay, so XP and the streak never go down.
- **Nothing is saved twice.** Percentages, levels and streaks are calculated.

## Progress

- A task gives its **contribution** to the project, in %. If it is empty, the tasks share the rest equally: 4 tasks give 25% each.
- A task can have a **standard** and a second contribution. A result at or above the standard gives the second one. Example: normal 25%, standard 7, reached 50%. A result of 8.5 gives 50%, and 6.5 gives 25%.
- A finished task keeps what it earned. Adding a task never lowers the project's %.
- A habit has one % for all its planned days together. 0% means XP only.
- A project stops at 100%. Then the app asks if the final result is true. Only a yes completes it.
- Milestone % is each project's % × its share, added together.
- XP: 20 for a task, 40 when its result reaches the standard, 100 for a confirmed project. XP never goes down, except when the user undoes something.

## Day and mood

- A day ends at 03:00. The week starts on Monday.
- Tasks have no duration.
- *Not in the mood* shows only habits and a short gym session. *Normal* shows everything. *Super* also offers up to 2 tasks from the next days.
- An unfinished task never moves by itself. The next morning the app asks: today, new date or drop.
- The streak ends only after two zero days in a row.

## Gym

- A finished set gives 1 point to the main muscle and 0.5 to each helping muscle. A new best set gives 2 more to the main muscle.
- One muscle earns at most 15 points a week.
- Going from level 1 to 2 needs 4 points, from 2 to 3 needs 8, and so on.

## Home screen widget

- It shows the tasks of today. When not all of them fit, the open ones come first.
- The lights of the tower show how much of today is done. All lights are on only when every task of today is finished.
- A tap finishes a task, also when the app is closed. A task with a standard opens the app, because it needs a number.
- A tap on anything else opens the app.
- It stays easy to read on every wallpaper: white text always stands on the dark buildings.
