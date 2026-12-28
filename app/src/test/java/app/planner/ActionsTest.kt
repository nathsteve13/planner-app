package app.planner

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.doubleClick
import app.planner.core.Percent
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** One test for each thing that the user can do. */
class ActionsTest : AppTest() {
    private fun progress(project: Long) = plan().progress(project)

    @Test
    fun `create a project and its first task`() {
        show()
        tap("Create my first project")
        type("Name", "Learn to cook")
        type("Finished when", "I can cook 10 meals")
        tap("Create project")
        waitFor("No open tasks.")
        tap("Add task")
        type("Task", "Cook soup")
        waitFor("Finishing it adds 100% to Learn to cook.")
        tap("Save task")
        waitForData("the task is saved") { tasks().size == 1 }
        waitFor("+100%")
        assertEquals("Cook soup", plan().openTasks(plan().projects.single().id).single().title)
    }

    @Test
    fun `create a habit with its own percent`() {
        val project = saveLanguageCourse()
        show()
        tapIcon("Add")
        tap("A small step for one project")
        type("Task", "Learn 10 words")
        tap("Repeat")
        type("Contribution of the whole habit, in %", "20")
        tap("Save task")
        waitFor("Task saved")
        val habit = plan().openTasks(project).single { it.isHabit }
        assertEquals(Percent(20_000), habit.contribution)
    }

    @Test
    fun `a project without a name is not saved`() {
        show()
        tap("Create my first project")
        tap("Create project")
        waitFor("Give the project a name.")
        assertEquals(0, plan().projects.size)
    }

    @Test
    fun `a result above the standard gives 50 percent`() {
        val project = saveLanguageCourse()
        show()
        tapIcon("Finish Practice test 1")
        type("Your score", "8.5")
        tap("Save result")
        waitFor("You reached your standard of 7, so this counts more.")
        waitFor("+50%")
        assertEquals(Percent(50_000), progress(project))
        assertEquals(40, plan().xp)
    }

    @Test
    fun `a result below the standard still gives the equal share`() {
        val project = saveLanguageCourse()
        show()
        tapIcon("Finish Practice test 1")
        type("Your score", "6")
        tap("Save result")
        waitFor("Your standard is 7. You still get the normal 25%.")
        assertEquals(Percent(25_000), progress(project))
    }

    @Test
    fun `an empty result is not saved`() {
        saveLanguageCourse()
        show()
        tapIcon("Finish Practice test 1")
        tap("Save result")
        waitFor("Write your result as a number.")
        assertEquals(0, plan().xp)
    }

    @Test
    fun `change a result after saving it`() {
        val project = saveLanguageCourse()
        show()
        tapIcon("Finish Practice test 1")
        type("Your score", "6")
        tap("Save result")
        tap("Change the result")
        type("Your score", "7")
        tap("Save result")
        waitFor("You reached your standard of 7, so this counts more.")
        assertEquals(Percent(50_000), progress(project))
        assertEquals(40, plan().xp)
    }

    @Test
    fun `undo a finished task`() {
        val project = saveLanguageCourse()
        show()
        tapIcon("Finish Practice test 1")
        type("Your score", "8.5")
        tap("Save result")
        tap("Undo, I didn't finish it")
        waitFor("Undone")
        assertEquals(Percent.Zero, progress(project))
        assertEquals(0, plan().xp)
        rule.onNodeWithContentDescription("Finish Practice test 1").assertIsDisplayed()
    }

    @Test
    fun `finish a habit, and a double tap counts once`() {
        val habit = saveHabit(saveLanguageCourse())
        show()
        rule.onNodeWithContentDescription("Finish Learn 10 words").performTouchInput { doubleClick() }
        waitFor("+20 XP")
        assertEquals(1, plan().habitDays(habit))
        assertEquals(20, plan().xp)
        assertEquals(1, plan().streak(today))
    }

    @Test
    fun `at 100 percent the app asks if the result is true`() {
        val project = saveLanguageCourse()
        show()
        for (number in 1..4) finishDirectly("Practice test $number", if (number <= 2) 8.0 else null)
        tap("Milestones")
        tap("Language course")
        waitFor("You reached 100%. Is the final result true?")
        tap("Yes, it is true")
        waitFor("Language course is complete")
        assertEquals(today, plan().project(project)?.confirmedOn)
        tap("Back to today")
        waitFor("Priorities")
    }

    private fun finishDirectly(title: String, result: Double?) {
        val task = tasks().single { it.title == title }
        rule.runOnUiThread { model.finish(task.id, result) { } }
        waitForData("$title is finished") { plan().task(task.id)?.isDone == true }
    }

    @Test
    fun `edit a task`() {
        saveLanguageCourse()
        show()
        tap("Practice test 1")
        tap("Edit task")
        type("Task", "Mock exam")
        tap("Save task")
        waitFor("Task saved")
        waitFor("Mock exam")
        waitUntilGone("Practice test 1")
    }

    @Test
    fun `delete a task and undo it`() {
        saveLanguageCourse()
        show()
        tap("Practice test 1")
        tap("Edit task")
        tap("Delete task")
        waitFor("Task deleted")
        waitUntilGone("Practice test 1")
        tap("Undo")
        waitFor("Practice test 1")
        assertEquals(4, tasks().size)
    }

    @Test
    fun `delete a project and bring it back`() {
        val project = saveLanguageCourse()
        show()
        tap("Milestones")
        tap("Language course")
        tap("Edit project")
        tap("Delete project")
        waitFor("Delete Language course?")
        waitForData("the question is on the screen") { plan().project(project) != null }
        tapLast("Delete project")
        waitFor("Deleted projects")
        assertNull(plan().projects.find { it.id == project })
        tap("Bring back")
        waitUntilGone("Deleted projects")
        assertEquals(project, plan().projects.single().id)
    }

    @Test
    fun `export, delete everything and restore`() {
        val project = saveLanguageCourse()
        show()
        finishDirectly("Practice test 1", 8.5)
        openBackup()
        waitFor("Never")
        tap("Export now")
        waitFor("Exported")
        rule.runOnUiThread { model.delete(plan().projects.single()) }
        waitForData("the project is deleted") { plan().projects.isEmpty() }
        tap("Restore from a file")
        waitFor("Restore this backup?")
        waitFor("5 May 2027")
        tap("Replace and restore")
        waitFor("Backup restored")
        assertEquals(Percent(50_000), progress(project))
        assertEquals(40, plan().xp)
        assertEquals(4, tasks().size)
    }

    @Test
    fun `a wrong file changes nothing`() {
        saveLanguageCourse()
        file.writeText("This is not a backup.")
        show()
        openBackup()
        tap("Restore from a file")
        waitFor("This file is not a backup of this app, or it is damaged. Nothing changed.")
        assertEquals(4, tasks().size)
    }

    private fun openBackup() {
        tapIcon("Menu")
        tap("Backup and storage")
    }

    @Test
    fun `the level opens its explanation`() {
        saveLanguageCourse()
        show()
        tapIcon("Level 1")
        waitFor("A confirmed project")
        waitFor("0 of 100 XP to level 2")
    }
}
