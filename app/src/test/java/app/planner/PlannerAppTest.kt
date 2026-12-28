package app.planner

import androidx.activity.ComponentActivity
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.junit4.StateRestorationTester
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import app.planner.ui.PlannerApp
import app.planner.ui.PlannerTheme
import com.github.takahirom.roborazzi.captureRoboImage
import java.time.LocalDateTime
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(qualifiers = "w390dp-h844dp-xhdpi")
class PlannerAppTest {
    @get:Rule
    val rule = createAndroidComposeRule<ComponentActivity>()

    private val lateNight = { LocalDateTime.of(2027, 5, 6, 0, 30) }

    private fun show(dark: Boolean = false) = rule.setContent { PlannerTheme(dark) { PlannerApp(lateNight) } }

    private fun picture(name: String) = rule.onRoot().captureRoboImage("build/screens/$name.png")

    @Test
    fun `after midnight Today still shows the day that is ending`() {
        show()
        rule.onNodeWithText("Wednesday,\n5 May").assertIsDisplayed()
    }

    @Test
    fun `every tab opens`() {
        show()
        for ((tab, message) in listOf(
            "Milestones" to "No milestones yet",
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
        rule.onNodeWithText("Gym").performClick()
        rule.onNodeWithText("No routine yet").assertIsDisplayed()
        rule.runOnUiThread { rule.activity.onBackPressedDispatcher.onBackPressed() }
        rule.onNodeWithText("Your city starts here").assertIsDisplayed()
        assertFalse(rule.activity.isFinishing)
        rule.runOnUiThread { rule.activity.onBackPressedDispatcher.onBackPressed() }
        assertTrue(rule.activity.isFinishing)
    }

    @Test
    fun `the open tab is kept when Android restarts the screen`() {
        val restoration = StateRestorationTester(rule)
        restoration.setContent { PlannerTheme { PlannerApp(lateNight) } }
        rule.onNodeWithText("Evaluate").performClick()
        restoration.emulateSavedInstanceStateRestore()
        rule.onNodeWithText("No notes here").assertIsDisplayed()
    }

    @Test
    fun `add says when it will work`() {
        show()
        rule.onNodeWithContentDescription("Add").performClick()
        rule.onNodeWithText("You can add projects and tasks in the next version.").assertIsDisplayed()
    }

    @Test
    fun `pictures in light`() {
        show()
        picture("today-light")
        rule.onNodeWithText("Gym").performClick()
        picture("gym-light")
    }

    @Test
    fun `pictures in dark`() {
        show(dark = true)
        picture("today-dark")
    }

    @Test
    @Config(qualifiers = "w360dp-h640dp-xhdpi")
    fun `pictures on a small phone with large text`() {
        RuntimeEnvironment.setFontScale(1.5f)
        show()
        picture("today-large-text")
    }
}
