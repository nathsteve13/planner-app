package app.planner.ui

import androidx.compose.animation.AnimatedContentTransitionScope
import androidx.compose.animation.ContentTransform
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.Saver
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue

// Compose can do this in a few lines, so the app needs no navigation library.

enum class Screen(val tab: Tab?) {
    Today(Tab.Today),
    Milestones(Tab.Milestones),
    Evaluate(Tab.Evaluate),
    Gym(Tab.Gym),
    Project(Tab.Milestones),
    ProjectForm(null),
    TaskForm(null),
    Backup(null),
}

/** One screen, with the ID of what it shows. 0 means something new. */
data class Place(val screen: Screen, val id: Long = 0, val projectId: Long = 0)

enum class Move { Forward, Back, Left, Right }

class Navigator(start: List<Place>) {
    var stack by mutableStateOf(start)
        private set
    var move by mutableStateOf(Move.Forward)
        private set

    val place get() = stack.last()
    val canGoBack get() = stack != Home

    fun go(place: Place) {
        move = Move.Forward
        stack = stack + place
    }

    /** From another tab, the first Back returns to Today. */
    fun back() {
        move = Move.Back
        stack = if (stack.size > 1) stack.dropLast(1) else Home
    }

    fun tab(tab: Tab) {
        val old = place.screen.tab
        move = when {
            old == null || old == tab -> Move.Back
            tab > old -> Move.Right
            else -> Move.Left
        }
        stack = listOf(Place(Screen.valueOf(tab.name)))
    }

    /** Opens a new project with the project list behind it, and not the form. */
    fun openProject(id: Long) {
        move = Move.Forward
        stack = listOf(Place(Screen.Milestones), Place(Screen.Project, id))
    }

    companion object {
        private val Home = listOf(Place(Screen.Today))

        val Saver = Saver<Navigator, ArrayList<String>>(
            save = { navigator -> ArrayList(navigator.stack.map { "${it.screen.name}/${it.id}/${it.projectId}" }) },
            restore = { saved ->
                Navigator(saved.map { text -> text.split('/').let { Place(Screen.valueOf(it[0]), it[1].toLong(), it[2].toLong()) } })
            },
        )

        fun startAtToday() = Navigator(Home)
    }
}

@Composable
fun rememberNavigator(): Navigator = rememberSaveable(saver = Navigator.Saver) { Navigator.startAtToday() }

/** A new screen comes from the right, Back reverses it, and tabs slide toward their own side. */
fun AnimatedContentTransitionScope<Place>.screenMotion(move: Move): ContentTransform {
    val (enter, exit) = when (move) {
        Move.Forward -> 0.26f to -0.10f
        Move.Back -> -0.10f to 0.26f
        Move.Right -> 0.14f to -0.14f
        Move.Left -> -0.14f to 0.14f
    }
    return (slideInHorizontally(tween(320, easing = SmoothOut)) { (it * enter).toInt() } + fadeIn(tween(240, easing = SmoothOut)))
        .togetherWith(slideOutHorizontally(tween(240, easing = SmoothOut)) { (it * exit).toInt() } + fadeOut(tween(160)))
        .apply { targetContentZIndex = if (move == Move.Back) -1f else 1f }
}
