package app.planner

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.StateRestorationTester
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class PlannerAppTest : AppTest() {
    @Test
    fun `after midnight Today still shows the day that is ending`() {
        now = today.plusDays(1).atTime(0, 30)
        show()
        rule.onNodeWithText("Wednesday,\n5 May").assertIsDisplayed()
    }

    @Test
    fun `every tab opens`() {
        show()
        for ((tab, message) in listOf(
            "Milestones" to "No projects yet",
            "Evaluate" to "No notes here",
            "Gym" to "No routine yet",
            "Today" to "Your city starts here",
        )) {
            rule.onNodeWithText(tab).performClick()
            rule.onNodeWithText(message).assertIsDisplayed()
        }
    }

    @Test
    fun `back returns to Today first and then leaves the app`() {
        show()
        tap("Gym")
        rule.onNodeWithText("No routine yet").assertIsDisplayed()
        back()
        rule.onNodeWithText("Your city starts here").assertIsDisplayed()
        assertFalse(rule.activity.isFinishing)
        back()
        assertTrue(rule.activity.isFinishing)
    }

    @Test
    fun `a half-written form is kept when Android restarts the screen`() {
        val restoration = StateRestorationTester(rule)
        restoration.setContent { App() }
        tap("Create my first project")
        type("Name", "Paint the garden")
        restoration.emulateSavedInstanceStateRestore()
        waitFor("Paint the garden")
    }

    @Test
    fun `a closed form starts empty the next time`() {
        show()
        tap("Create my first project")
        type("Name", "Paint the garden")
        back()
        tap("Create my first project")
        waitUntilGone("Paint the garden")
    }
}
