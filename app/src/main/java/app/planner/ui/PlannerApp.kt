package app.planner.ui

import androidx.activity.compose.BackHandler
import androidx.annotation.StringRes
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.expandVertically
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.TextAutoSize
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarDuration
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.SnackbarResult
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalResources
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.planner.PlannerModel
import app.planner.R
import app.planner.core.Plan
import java.time.LocalDate
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch

enum class Tab(
    val icon: ImageVector,
    @param:StringRes val title: Int,
    @param:StringRes val emptyTitle: Int,
    @param:StringRes val emptyText: Int,
) {
    Today(PlannerIcons.Today, R.string.tab_today, R.string.today_empty_title, R.string.today_empty_text),
    Milestones(PlannerIcons.Milestones, R.string.tab_milestones, R.string.milestones_empty_title, R.string.milestones_empty_text),
    Evaluate(PlannerIcons.Evaluate, R.string.tab_evaluate, R.string.evaluate_empty_title, R.string.evaluate_empty_text),
    Gym(PlannerIcons.Gym, R.string.tab_gym, R.string.gym_empty_title, R.string.gym_empty_text),
}

/** What a screen needs: the data of this moment, and the ways to change something or go somewhere. */
class Desk(
    val plan: Plan,
    val day: LocalDate,
    val model: PlannerModel,
    val navigator: Navigator,
    val open: (Sheet) -> Unit,
    val say: (Int) -> Unit,
    val sayWithUndo: (Int, () -> Unit) -> Unit,
    /** Finishes a task, and asks for the result first when it has a standard. */
    val finish: (Long) -> Unit,
)

@Composable
fun PlannerApp(model: PlannerModel) {
    val plan by model.plan.collectAsStateWithLifecycle()
    val day by model.day.collectAsStateWithLifecycle()
    LifecycleResumeEffect(model) {
        model.lookAtClock()
        onPauseOrDispose { }
    }

    val navigator = rememberNavigator()
    var sheet by rememberSaveable(stateSaver = Sheet.Saver) { mutableStateOf<Sheet?>(null) }
    val messages = remember { SnackbarHostState() }
    val scope = rememberCoroutineScope()
    val texts = LocalResources.current

    // The first Back returns to Today, and the second one leaves the app.
    BackHandler(enabled = navigator.canGoBack) { navigator.back() }

    // A message sits where the Save button of a form is, so it leaves when a form opens.
    LaunchedEffect(navigator.place) {
        if (navigator.place.screen.tab == null) messages.currentSnackbarData?.dismiss()
    }

    val shown = plan
    Box(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
        if (shown == null) return@Box
        val say = { text: Int -> scope.say(messages, texts.getString(text)) }
        val desk = Desk(
            plan = shown,
            day = day,
            model = model,
            navigator = navigator,
            open = { sheet = it },
            say = say,
            sayWithUndo = { text, undo -> scope.say(messages, texts.getString(text), texts.getString(R.string.undo), undo) },
            finish = { id ->
                if (shown.task(id)?.standard != null) {
                    sheet = Sheet.Result(id)
                } else {
                    val from = navigator.place
                    val wasOpen = sheet
                    model.finish(id) { done ->
                        scope.launch {
                            // First the check mark, then what it changed.
                            if (wasOpen == null) motionPause(620)
                            if (navigator.place == from && sheet == wasOpen) sheet = Sheet.Done(done)
                        }
                    }
                }
            },
        )
        Shell(desk, messages, adding = sheet == Sheet.Add)
        Sheets(desk, sheet) { sheet = it }
    }
}

/** A new message replaces the old one, so the user never waits for a list of messages. */
private fun CoroutineScope.say(messages: SnackbarHostState, text: String, action: String? = null, onAction: () -> Unit = {}) {
    messages.currentSnackbarData?.dismiss()
    launch {
        val length = if (action == null) SnackbarDuration.Short else SnackbarDuration.Long
        if (messages.showSnackbar(text, action, duration = length) == SnackbarResult.ActionPerformed) onAction()
    }
}

@Composable
private fun Shell(desk: Desk, messages: SnackbarHostState, adding: Boolean) {
    val navigator = desk.navigator
    Scaffold(
        contentWindowInsets = WindowInsets.safeDrawing,
        snackbarHost = { SnackbarHost(messages) },
        bottomBar = {
            AnimatedVisibility(navigator.place.screen.tab != null, enter = expandVertically(), exit = shrinkVertically()) {
                TabBar(
                    selected = navigator.place.screen.tab,
                    adding = adding,
                    onSelect = navigator::tab,
                    onAdd = { desk.open(Sheet.Add) },
                )
            }
        },
    ) { insets ->
        // The bar and the sky handle their own edges, so only the bottom is needed here.
        val bottom = Modifier.fillMaxSize().padding(bottom = insets.calculateBottomPadding())
        val places = rememberSaveableStateHolder()
        AnimatedContent(
            navigator.place,
            bottom.consumeWindowInsets(WindowInsets.navigationBars).imePadding(),
            transitionSpec = { screenMotion(navigator.move) },
            label = "screen",
        ) { place ->
            places.SaveableStateProvider(place.toString()) { ScreenOf(place, desk) }
        }
        // A form that is closed starts empty the next time.
        var known by remember { mutableStateOf(navigator.stack) }
        LaunchedEffect(navigator.stack) {
            (known - navigator.stack.toSet()).filter { it.screen.tab == null }.forEach { places.removeState(it.toString()) }
            known = navigator.stack
        }
    }
}

@Composable
private fun ScreenOf(place: Place, desk: Desk) = when (place.screen) {
    Screen.Today -> TodayScreen(desk)
    Screen.Milestones -> ProjectsScreen(desk)
    Screen.Evaluate -> EmptyTab(Tab.Evaluate)
    Screen.Gym -> EmptyTab(Tab.Gym)
    Screen.Project -> ProjectScreen(desk, place.id)
    Screen.ProjectForm -> ProjectFormScreen(desk, place.id)
    Screen.TaskForm -> TaskFormScreen(desk, place.id, place.projectId)
    Screen.Backup -> BackupScreen(desk)
}

@Composable
private fun EmptyTab(tab: Tab) {
    Column(
        Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .windowInsetsPadding(WindowInsets.statusBars)
            .padding(Edge),
    ) {
        Text(
            stringResource(tab.title),
            Modifier.semantics { heading() },
            style = MaterialTheme.typography.headlineMedium,
        )
        EmptyMessage(tab)
    }
}

@Composable
fun EmptyMessage(tab: Tab, action: @Composable () -> Unit = {}) {
    Column(
        Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 26.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(7.dp),
    ) {
        Text(stringResource(tab.emptyTitle), textAlign = TextAlign.Center, style = MaterialTheme.typography.titleLarge)
        Dim(stringResource(tab.emptyText), Modifier.padding(bottom = 9.dp), align = TextAlign.Center)
        action()
    }
}

@Composable
private fun TabBar(selected: Tab?, adding: Boolean, onSelect: (Tab) -> Unit, onAdd: () -> Unit) {
    Surface(color = MaterialTheme.colorScheme.background) {
        Column(Modifier.windowInsetsPadding(WindowInsets.navigationBars)) {
            HorizontalDivider(color = PlannerTheme.colors.line)
            Row(
                Modifier.fillMaxWidth().padding(horizontal = 6.dp, vertical = 6.dp).selectableGroup(),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                TabButton(Tab.Today, selected, onSelect)
                TabButton(Tab.Milestones, selected, onSelect)
                // The + turns into a cross while the Add sheet is open.
                val turn by animateFloatAsState(if (adding) 135f else 0f, spring(dampingRatio = 0.6f, stiffness = 400f), label = "plus")
                Box(
                    Modifier
                        .padding(horizontal = 5.dp)
                        .press(onClick = onAdd)
                        .clip(RoundedCornerShape(17.dp))
                        .background(MaterialTheme.colorScheme.primary)
                        .size(54.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        PlannerIcons.Plus,
                        stringResource(R.string.add),
                        Modifier.size(26.dp).graphicsLayer { rotationZ = turn },
                        tint = MaterialTheme.colorScheme.onPrimary,
                    )
                }
                TabButton(Tab.Evaluate, selected, onSelect)
                TabButton(Tab.Gym, selected, onSelect)
            }
        }
    }
}

@Composable
private fun RowScope.TabButton(tab: Tab, selected: Tab?, onSelect: (Tab) -> Unit) {
    val isSelected = tab == selected
    val color by animateColorAsState(if (isSelected) MaterialTheme.colorScheme.primary else PlannerTheme.colors.dim, label = "tab colour")
    val marker by animateFloatAsState(if (isSelected) 1f else 0f, spring(dampingRatio = 0.7f, stiffness = 500f), label = "tab marker")
    val jump = remember { Animatable(0f) }
    LaunchedEffect(isSelected) {
        if (isSelected) {
            jump.snapTo(-5f)
            jump.animateTo(0f, spring(dampingRatio = 0.35f, stiffness = 500f))
        }
    }
    val tint = PlannerTheme.colors.tint
    Column(
        Modifier
            .weight(1f)
            .clip(RoundedCornerShape(14.dp))
            .selectable(isSelected, role = Role.Tab, onClick = { onSelect(tab) })
            .heightIn(min = 52.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(2.dp, Alignment.CenterVertically),
    ) {
        Box(contentAlignment = Alignment.Center) {
            Box(
                Modifier
                    .size(56.dp, 28.dp)
                    .graphicsLayer {
                        scaleX = 0.4f + 0.6f * marker
                        alpha = marker.coerceIn(0f, 1f)
                    }
                    .background(tint, RoundedCornerShape(11.dp)),
            )
            Icon(tab.icon, contentDescription = null, Modifier.graphicsLayer { translationY = jump.value * density }, tint = color)
        }
        Text(
            stringResource(tab.title),
            color = color,
            // At large text settings the four names shrink a little instead of losing letters.
            autoSize = TextAutoSize.StepBased(minFontSize = 8.sp, maxFontSize = 13.sp, stepSize = 0.5.sp),
            maxLines = 1,
            style = MaterialTheme.typography.labelMedium,
        )
    }
}
