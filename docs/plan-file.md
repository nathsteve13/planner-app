# A plan as a JSON file

*Import a plan* in the + menu reads this. In the app, *Show the example* gives a file with every part. An AI can write one if you give it this page.

```json
{
  "format": 1,
  "milestones": [
    { "name": "New language", "start": "2027-05-05", "end": "2027-11-01", "if_missed": "Move the test by 2 months" }
  ],
  "projects": [
    {
      "name": "French certificate",
      "milestone": "New language",
      "share": 100,
      "start": "2027-05-05",
      "end": "2027-09-02",
      "finished_when": "I pass the B1 exam",
      "tasks": [
        { "title": "Practice test 1", "due": "2027-05-19", "tier": "must", "contribution": 25, "result": "Score", "standard": 60, "if_reached": 50,
          "about": "Use the [first test](https://example.org), without a dictionary.", "done_when": ["I finished in 60 minutes", "I read every mistake again"] },
        { "title": "Learn 10 words", "repeat": "daily", "contribution": 0 },
        { "title": "Talk with a friend", "times_a_week": 2 }
      ]
    },
    {
      "type": "gym",
      "name": "Gym",
      "times_a_week": 3,
      "days": [
        { "name": "Upper body", "exercises": [{ "name": "Bench press", "sets": 4, "reps": 8 }] },
        { "name": "Legs", "exercises": [{ "name": "Squat", "sets": 4, "reps": 8 }, { "name": "Plank", "sets": 3, "seconds": 40 }] }
      ]
    }
  ]
}
```

| Field | What it means |
| --- | --- |
| `format` | Always 1. |
| dates | Year, month and day, such as `"2027-05-05"`. |
| `share` | How much a project counts for its milestone, in %. Without it, projects divide the rest equally. |
| `finished_when` | The result that finishes the project. A new project needs it. |
| `due` | The last day for a task. Without it, the end of the project counts. |
| `tier` | `"must"`, `"should"` or `"could"`. Without it, `"should"`. |
| `contribution` | What a task adds to its project, in %. Without it, tasks divide the rest equally. |
| gym | It goes on for years. Dates and `finished_when` are possible, but not needed. |
| `result`, `standard`, `if_reached` | A number that you enter when you finish, the number you want to reach, and the % that it then adds. |
| `about` | What to read or do. A link is `https://…` or `[name](https://…)`, and opens in the browser. |
| `done_when` | A list of boxes that the user ticks inside the task. |
| `repeat` | `"daily"`, or a list of days such as `["monday", "friday"]`. |
| `times_a_week` | A habit without fixed days, 1 to 7. |
| `main`, `helping` | Only for an exercise that the app does not know: lists of `chest`, `shoulders`, `biceps`, `triceps`, `forearms`, `abs`, `traps`, `upperBack`, `lowerBack`, `glutes`, `quads`, `hamstrings` and `calves`. |

A project, milestone or open task with the same name is updated, and only with what the file says. Finished tasks always stay.
