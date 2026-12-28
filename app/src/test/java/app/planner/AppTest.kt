package app.planner

import android.net.Uri
import androidx.activity.ComponentActivity
import androidx.activity.compose.LocalActivityResultRegistryOwner
import androidx.activity.result.ActivityResultRegistry
import androidx.activity.result.ActivityResultRegistryOwner
import androidx.activity.result.contract.ActivityResultContract
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithContentDescription
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onLast
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextReplacement
import androidx.core.app.ActivityOptionsCompat
import androidx.room.Room
import androidx.test.core.app.ApplicationProvider
import app.planner.core.Percent
import app.planner.core.Project
import app.planner.core.Task
import app.planner.data.PlannerDatabase
import app.planner.data.PlannerStore
import app.planner.ui.PlannerApp
import app.planner.ui.PlannerTheme
import com.github.takahirom.roborazzi.captureScreenRoboImage
import java.io.File
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.LocalDateTime
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Rule
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/** Runs the whole app with an empty database in memory. The day is Wednesday, 5 May 2027. */
@RunWith(RobolectricTestRunner::class)
@Config(qualifiers = "w390dp-h844dp-xhdpi")
abstract class AppTest {
    @get:Rule
    val rule = createAndroidComposeRule<ComponentActivity>()

    protected val today: LocalDate = LocalDate.of(2027, 5, 5)
    protected var now: LocalDateTime = today.atTime(20, 0)

    private val database =
        Room.inMemoryDatabaseBuilder(ApplicationProvider.getApplicationContext(), PlannerDatabase::class.java).build()
    protected val store = PlannerStore(database)
    protected val model by lazy { PlannerModel(store) { now } }

    /** The file that the test "chooses" when the app asks Android for one. */
    protected val file: File = File.createTempFile("test", ".planner-backup")

    @After
    fun close() {
        file.delete()
        database.close()
    }

    @Composable
    protected fun App(dark: Boolean = false) {
        val files = object : ActivityResultRegistryOwner {
            override val activityResultRegistry = object : ActivityResultRegistry() {
                override fun <I, O> onLaunch(requestCode: Int, contract: ActivityResultContract<I, O>, input: I, options: ActivityOptionsCompat?) {
                    dispatchResult(requestCode, Uri.fromFile(file))
                }
            }
        }
        CompositionLocalProvider(LocalActivityResultRegistryOwner provides files) {
            PlannerTheme(dark) { PlannerApp(model) }
        }
    }

    protected fun show(dark: Boolean = false) {
        rule.setContent { App(dark) }
        rule.waitUntil(WAIT) { model.plan.value != null }
        rule.waitForIdle()
    }

    // Invented examples.

    /** A project with four practice tests of 25% each. The first two have the standard 7 and give 50% if it is reached. */
    protected fun saveLanguageCourse(): Long = runBlocking {
        val project = store.save(
            Project(name = "Language course", colour = 1, start = today.minusDays(20), end = today.plusDays(40), finishedWhen = "I pass the final test"),
        )
        for (number in 1..4) {
            val measured = number <= 2
            store.save(
                Task(
                    projectId = project, title = "Practice test $number", date = today.plusDays(number - 1L), priority = number == 1,
                    resultName = "Score".takeIf { measured }, standard = 7.0.takeIf { measured }, reached = Percent(50_000).takeIf { measured },
                ),
            )
        }
        project
    }

    protected fun saveHabit(project: Long, title: String = "Learn 10 words"): Long = runBlocking {
        store.save(Task(projectId = project, title = title, repeat = DayOfWeek.entries.toSet()))
    }

    protected fun plan() = runBlocking { store.plan.first() }

    protected fun tasks() = plan().let { plan -> plan.projects.flatMap { plan.tasks(it.id) } }

    // What the user does and sees.

    protected fun tap(text: String) {
        waitFor(text)
        val node = rule.onNodeWithText(text)
        runCatching { node.performScrollTo() }
        node.performClick()
        rule.waitForIdle()
    }

    /** For a word that is on the page and also on the sheet above it. */
    protected fun tapLast(text: String) {
        waitFor(text)
        rule.onAllNodesWithText(text).onLast().performClick()
        rule.waitForIdle()
    }

    protected fun tapIcon(label: String) {
        rule.waitUntil(WAIT) { rule.onAllNodesWithContentDescription(label).fetchSemanticsNodes().isNotEmpty() }
        rule.onNodeWithContentDescription(label).performClick()
        rule.waitForIdle()
    }

    protected fun type(field: String, text: String) {
        val node = rule.onNode(hasSetTextAction() and hasContentDescription(field))
        node.performScrollTo()
        node.performTextReplacement(text)
    }

    protected fun waitFor(text: String): SemanticsNodeInteraction {
        rule.waitUntil("\"$text\" is on the screen", WAIT) { rule.onAllNodesWithText(text).fetchSemanticsNodes().isNotEmpty() }
        return rule.onAllNodesWithText(text)[0]
    }

    protected fun waitUntilGone(text: String) =
        rule.waitUntil("\"$text\" is gone", WAIT) { rule.onAllNodesWithText(text).fetchSemanticsNodes().isEmpty() }

    protected fun waitForData(what: String, check: () -> Boolean) = rule.waitUntil(what, WAIT, check)

    protected fun back() {
        rule.runOnUiThread { rule.activity.onBackPressedDispatcher.onBackPressed() }
        rule.waitForIdle()
    }

    protected fun picture(name: String) = captureScreenRoboImage("build/screens/$name.png")

    private companion object {
        const val WAIT = 10_000L
    }
}
