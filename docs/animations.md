# Animations

Every action in the app has an animation. `design/planner-design.html` shows all of them, and `design/source/motion.js` holds the exact times and curves.

## Rules

1. An animation shows where something came from, or what changed. It is never only decoration.
2. The user never waits. A tap during an animation works at once, and the data is saved before the animation starts.
3. Moving to another screen takes at most 0.4 seconds. A reward may take longer, because the user can close it at any time.
4. When the phone asks for less motion (*Remove animations* on Android, *Reduce Motion* on iPhone), nothing moves and everything shows its final state.
5. A new action is not finished until it has a row in this table.

## Every action

| Action | What moves |
| --- | --- |
| Change tab | The screen slides toward the side of the new tab. The marker slides under the icon, and each icon has its own small move. |
| Open or go back | The new screen comes from the right. Going back reverses it. |
| Open a milestone | The view zooms in, and the buildings grow one after another. |
| See the time line | The bars grow from their start, one after another. Another zoom stretches them and moves to today. |
| Open or close a sheet | It slides up or down, and its lines follow. It can be pulled down to close. The + turns into a cross in the Add sheet. |
| Press a button | It gets a little smaller under the finger. |
| Finish a task | The check draws itself. Then the new blocks drop on the building in gold, and the numbers and bars count up. |
| Open Today, Milestones or a project | The buildings grow one after another. |
| Turn the city | It follows the finger and turns a little further after it. |
| Pick a task | The check draws itself with small sparks, and the number of picked tasks changes. |
| Tick a box inside a task | The check draws itself with small sparks, and the count above changes. |
| New level | The level number turns into place, with confetti. |
| Create a project | A crane rises, brings the first stone, and the outline of the building grows. |
| Confirm a project | The lights turn on floor by floor, the flag goes up, then confetti. |
| Add, drop, move or delete an item | A new item pops in. A removed item leaves, and the others close the gap. |
| Change the mood | The switch slides and the sky changes colour slowly. |
| Change a choice or a number | The marker slides. A higher number comes from below, a lower one from above. |
| Choose exercises | The check draws itself with small sparks, and the number on the button changes. |
| See the points of a muscle | The bars grow from the bottom, one after another. |
| Finish a set | The check draws itself with small sparks. A new best pops in. |
| Finish a gym session | The body turns to each trained muscle. The muscle swells, glows and takes its new colour. |
| Muscle level up | The muscle glows gold with sparks, and its new level appears. |
| Turn the 3D body | It follows the finger and turns a little further after it. The buttons turn it to a side. |
| Open the gym | The body turns to the front, and its colours fill in. |
| Turn a notification on | The check draws itself with small sparks, and its time opens below it. |
| Import a plan | What was found, or what to fix, appears line by line. After the import the time line grows. |
| Write or change a note | The sheet slides up, and the new note pops in. |
| Search or filter notes | Results slide to their new place. |
| Mark a note as improved | Small sparks from the button. |
| Next day | Night passes with the moon, then the new day arrives. |
| Something is missing in a form | The message shakes once. |
| Undo | The check and the numbers go back. |
