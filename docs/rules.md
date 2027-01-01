# Rules of the app

These rules were agreed before the first code. Change them only when the owner decides so.

## Always

- **Offline.** No internet permission, login, server, ads or tracking.
- **Small.** The app file for one phone stays under 24 MB, or 30 MB with a 64-bit processor. All 3D parts together stay under 2 MB, and one project type under 300 KB.
- **Safe data.** Data leaves the phone only when the user exports it. Android's own cloud backup is off.
- **When it breaks**, the app keeps one short report on the phone. Only the user can save it as a file and share it.
- **Five tables:** milestones, projects, tasks, notes, settings. Details of one project type go into JSON, so a new type never changes the database.
- **Deleting is safe.** A deleted project can come back for 30 days. Then its texts are erased. Its numbers stay, so XP and the streak never go down.
- **Nothing is saved twice.** Percentages, levels and streaks are calculated.

## Progress

- A task gives its **contribution** to the project, in %. If it is empty, the tasks share the rest equally: 4 tasks give 25% each.
- A task can have a **standard** and a second contribution. A result at or above the standard gives the second one. Example: normal 25%, standard 7, reached 50%. A result of 8.5 gives 50%, and 6.5 gives 25%.
- A finished task keeps what it earned. Adding a task never lowers the project's %.
- A habit has one % for all its planned days together. 0% means XP only.
- A project stops at 100%. Then the app asks if the final result is true. Only a yes completes it.
- A project can belong to one **milestone** and has a share of it, in %. Projects without a share divide the rest equally. Milestone % is each project's % × its share, added together. Example: 50% of a project with a share of 40%, and 100% of one with a share of 60%, give 80%.
- The time line shows every milestone and project as a bar from its start to its end. The dark part is its progress.
- A late project keeps everything. The user gives it 2 more weeks, closes it without a result, or says that the result is already true. A closed project can be opened again.
- A task can explain itself: a text with links, and boxes under *Done when*. The boxes help the user to be honest. They change no XP and no %, and they never block *Finish*. The import keeps the ticks of boxes with the same text.
- XP: 20 for a task, 40 when its result reaches the standard, 100 for a confirmed project. XP never goes down, except when the user undoes something.

## Day and mood

- A day ends at 03:00. The week starts on Monday.
- Tasks have no duration.
- A task has a **due date**, the last day to finish it, and a **tier**: Must, Should or Could. Without a due date, the end of the project counts.
- Neither puts a task on a day. A new task waits in the list, also when it comes from a file.
- The user **picks** tasks for today or tomorrow, usually the evening before. The list shows the open tasks of all projects: first Must, then Should, then Could, and in each tier the earliest due date first. Tasks of projects that have not started are behind one button above the list, and the user can pick them early.
- Today and the widget show only the picked tasks and the habits of that day. A habit with fixed days comes by itself.
- A habit can also have a **number of times a week** without fixed days, such as gym 3 times a week. It waits in the list with "1 of 3 this week", and the user picks its days. Skipping it gives no warning, the count starts at 0 on Monday, and more than the goal is a bonus.
- Today warns about tasks that nobody picked and that are late or due in the next 2 days.
- Each day starts *Normal*, and the user can change the mood. *Not in the mood* shows only habits, and a short gym session if gym is picked: 2 exercises with 2 sets each. The other picked tasks can wait. *Normal* shows everything. *Super* also offers up to 2 more tasks from the list. The widget follows the mood.
- A picked task that is not finished is back in the list the next day, and Today says so. Example: picked for Monday and not finished. On Tuesday it is not on Today until the user picks it again.
- The streak ends only after two zero days in a row.

## The city

- Each project is a building, and each milestone a district. A building has about 100 blocks when it is finished, and the finished part is exactly the progress. A dashed outline shows the rest.
- Today shows the district of the current milestone, or every project when there is none. The Milestones tab shows the whole city above the time line.
- The lights and the flag come only when the user confirms the result.
- A drag turns the city, and a tap on a building opens its project. Every number is also in the text, so nothing is lost on a phone without 3D or with a screen reader.
- The city has no picture files. The app draws it from the plan.

## Gym

- Gym has a weekly goal and no fixed days. The next workout follows the order of the routine, not the weekday: after Day A comes Day B, also when days were skipped.
- The gym is one habit of the user, new or one that was there already. Its finished days stay, also those without sets, and the user can add the sets later.
- A **session** has the exercises of a training day, or only what the user chooses. Each set has a weight and repetitions, or seconds. Weight 0 means body weight. Every tap is saved, so closing the app loses nothing.
- A session can be finished when at least 2 exercises have a finished set, or 1 when it has only one exercise. It finishes the gym habit of that day, so each day has at most one session.
- The first numbers in a session are those of last time.
- A finished set gives 1 point to the main muscle and 0.5 to each helping muscle. A new best set gives 2 more to the main muscle, once for each exercise in a session. Example: 4 sets of bench press give the chest 4 points, and the shoulders and triceps 2 each. With a new best the chest gets 6.
- A new best has more weight, or the same weight and more repetitions. The first time is never a new best.
- The 3D body shows the level of each muscle as a colour. The list below it shows the same levels as numbers, for a phone without 3D and for a screen reader.
- The user can change or delete every old session. All points and levels are then calculated again.
- One muscle earns at most 15 points a week.
- Going from level 1 to 2 needs 4 points, from 2 to 3 needs 8, and so on.

## Import a plan

- The user can type everything in the app, or import a JSON file or pasted text in **format 1**. The app shows an example with every part, so a person or an AI can copy it.
- The app checks the whole file first and says what to fix and where. Nothing is saved before the user taps *Import*.
- What the app found takes the place of the text, so the *Import* button is always near. Both places open both kinds of files: *Import a plan* shows a backup before it replaces anything, and *Restore from a file* shows what is in a plan.
- The import only adds and updates. A project, milestone or open task with the same name is updated, and only with what the file says. Finished tasks and records always stay. The user can also add the project a second time.
- A gym in the file replaces the routine. Sessions and own exercises stay. For an unknown exercise, the user chooses the most similar one or adds it as new.
- This is different from *Restore from a file*, which replaces everything with a backup.

## Evaluation notes

- A note is one line about what to do better, with one category and, if the user wants, a project. It takes one tap from Today, from the + button, or after finishing a task.
- The first categories are Work, English, Study, Gym and Myself. The user can add more.
- The search finds notes that have every word, in any order. Capital letters and accents do not matter.
- A note is *Still a problem* until the user says *Improved*.
- A note can become a small task for tomorrow. It gives XP and changes no project.
- The weekly review shows the week from Monday, and Today offers it on Sunday. On a Monday it still shows the week before. It lists the notes of the last two weeks that are still a problem.

## Reminders

- There are three, each off until the user turns it on, each with its own time, and each at most once a day: *Plan your day* (every day, with what is picked, and a tap opens the list to pick from), *Plan tomorrow* (pick for tomorrow, and what is still open) and *Support* (late projects on Monday, a backup after 2 weeks on Saturday, the weekly review on Sunday).
- The user turns them on and chooses the hour in *Settings*. Today offers *Plan your day* once, until the user says yes or no.
- *Plan your day* comes every day, except when that day is already finished. The other two come only when there is something to say. Gym with a number of times a week never asks for anything.
- The phone shows them without the app and without internet. They make a sound and come at the chosen minute.
- After 2 weeks without opening the app they stop.

## Home screen widget

- It shows the tasks of today. When not all of them fit, the open ones come first.
- The lights of the tower show how much of today is done. All lights are on only when every task of today is finished.
- A tap finishes a task, also when the app is closed. A task with a standard opens the app, because it needs a number.
- A tap on anything else opens the app.
- It stays easy to read on every wallpaper: white text always stands on the dark buildings.
