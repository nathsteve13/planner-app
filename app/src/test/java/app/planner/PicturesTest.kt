package app.planner

import org.junit.Test
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config

/** Saves pictures of the screens in `app/build/screens`, to compare them with the design. */
class PicturesTest : AppTest() {
    private fun example() = saveLanguageCourse().also { saveHabit(it) }

    @Test
    fun `an empty app`() {
        show()
        picture("today-empty")
        tap("Milestones")
        picture("projects-empty")
        tap("Gym")
        picture("gym-empty")
    }

    @Test
    fun `the way through a task`() {
        example()
        show()
        picture("today")
        tap("Practice test 1")
        picture("task")
        tap("Finish and add my result")
        type("Your score", "8.5")
        picture("result")
        tap("Save result")
        waitFor("Keep going")
        picture("done")
        tap("Keep going")
        picture("today-done")
        tap("Milestones")
        picture("projects")
        tap("Language course")
        picture("project")
        tap("Add task")
        picture("task-form")
        tap("Repeat")
        picture("habit-form")
        tap("Once")
        tap("Yes, a number")
        tap("Save task")
        picture("task-form-mistake")
    }

    @Test
    fun `the other screens`() {
        example()
        show()
        tapIcon("Add")
        picture("add")
        tap("A goal with tasks and a result")
        picture("project-form")
        back()
        tapIcon("Level 1")
        picture("level")
        back()
        tapIcon("Menu")
        tap("Backup and storage")
        picture("backup")
    }

    @Test
    fun `in the dark`() {
        example()
        show(dark = true)
        picture("dark-today")
        tap("Practice test 1")
        picture("dark-task")
        tap("Open project")
        picture("dark-project")
    }

    @Test
    @Config(qualifiers = "w360dp-h640dp-xhdpi")
    fun `on a small phone with large text`() {
        RuntimeEnvironment.setFontScale(1.5f)
        example()
        show()
        picture("large-today")
        tapIcon("Finish Practice test 1")
        picture("large-result")
    }
}
