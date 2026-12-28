package app.planner.ui

import androidx.activity.compose.BackHandler
import androidx.annotation.StringRes
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.offset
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
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.LifecycleResumeEffect
import app.planner.R
import app.planner.core.planningDay
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.format.DateTimeFormatter
import java.util.Locale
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

@Composable
fun PlannerApp(now: () -> LocalDateTime = LocalDateTime::now) {
    var tab by rememberSaveable { mutableStateOf(Tab.Today) }
    val messages = remember { SnackbarHostState() }
    val scope = rememberCoroutineScope()
    val notReady = stringResource(R.string.add_not_ready)

    // The first Back returns to Today, and the second one leaves the app.
    BackHandler(enabled = tab != Tab.Today) { tab = Tab.Today }

    Scaffold(
        contentWindowInsets = WindowInsets.safeDrawing,
        snackbarHost = { SnackbarHost(messages) },
        bottomBar = {
            TabBar(
                selected = tab,
                onSelect = { tab = it },
                onAdd = {
                    if (messages.currentSnackbarData == null) scope.launch { messages.showSnackbar(notReady) }
                },
            )
        },
    ) { insets ->
        // The bar and the sky handle their own edges, so only the bottom is needed here.
        Box(Modifier.fillMaxSize().padding(bottom = insets.calculateBottomPadding())) {
            if (tab == Tab.Today) TodayScreen(now) else EmptyTab(tab)
        }
    }
}

@Composable
private fun TodayScreen(now: () -> LocalDateTime) {
    var day by remember { mutableStateOf(planningDay(now())) }
    // The app can stay open overnight, so look at the clock again when the user comes back.
    LifecycleResumeEffect(Unit) {
        day = planningDay(now())
        onPauseOrDispose { }
    }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        Box(
            Modifier
                .fillMaxWidth()
                .background(PlannerTheme.colors.sky)
                .windowInsetsPadding(WindowInsets.statusBars)
                .heightIn(min = 190.dp)
                .padding(horizontal = 18.dp, vertical = 16.dp),
        ) {
            Text(
                longDate(day),
                Modifier.semantics { heading() },
                color = PlannerTheme.colors.onSky,
                style = MaterialTheme.typography.headlineMedium,
            )
        }
        Surface(
            Modifier.fillMaxWidth().offset(y = (-24).dp),
            shape = RoundedCornerShape(topStart = 26.dp, topEnd = 26.dp),
            color = MaterialTheme.colorScheme.background,
        ) {
            EmptyMessage(Tab.Today)
        }
    }
}

@Composable
private fun EmptyTab(tab: Tab) {
    Column(
        Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .windowInsetsPadding(WindowInsets.statusBars)
            .padding(18.dp),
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
private fun EmptyMessage(tab: Tab) {
    Column(
        Modifier.fillMaxWidth().padding(horizontal = 26.dp, vertical = 44.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(7.dp),
    ) {
        Text(stringResource(tab.emptyTitle), textAlign = TextAlign.Center, style = MaterialTheme.typography.titleLarge)
        Text(
            stringResource(tab.emptyText),
            color = PlannerTheme.colors.dim,
            textAlign = TextAlign.Center,
            style = MaterialTheme.typography.bodyLarge,
        )
    }
}

@Composable
private fun TabBar(selected: Tab, onSelect: (Tab) -> Unit, onAdd: () -> Unit) {
    Surface(color = MaterialTheme.colorScheme.background) {
        Column(Modifier.windowInsetsPadding(WindowInsets.navigationBars)) {
            HorizontalDivider(color = PlannerTheme.colors.line)
            Row(
                Modifier.fillMaxWidth().padding(horizontal = 6.dp, vertical = 6.dp).selectableGroup(),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                TabButton(Tab.Today, selected, onSelect)
                TabButton(Tab.Milestones, selected, onSelect)
                Surface(
                    onClick = onAdd,
                    modifier = Modifier.padding(horizontal = 5.dp).size(54.dp),
                    shape = RoundedCornerShape(17.dp),
                    color = MaterialTheme.colorScheme.primary,
                    contentColor = MaterialTheme.colorScheme.onPrimary,
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(PlannerIcons.Plus, stringResource(R.string.add), Modifier.size(26.dp))
                    }
                }
                TabButton(Tab.Evaluate, selected, onSelect)
                TabButton(Tab.Gym, selected, onSelect)
            }
        }
    }
}

@Composable
private fun RowScope.TabButton(tab: Tab, selected: Tab, onSelect: (Tab) -> Unit) {
    val isSelected = tab == selected
    val color = if (isSelected) MaterialTheme.colorScheme.primary else PlannerTheme.colors.dim
    Column(
        Modifier
            .weight(1f)
            .selectable(isSelected, role = Role.Tab, onClick = { onSelect(tab) })
            .heightIn(min = 52.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(2.dp, Alignment.CenterVertically),
    ) {
        Icon(tab.icon, contentDescription = null, tint = color)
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

/** Such as "Wednesday, 5 May" on two lines. The app is in English for now, so the date is too. */
internal fun longDate(day: LocalDate): String = day.format(DateTimeFormatter.ofPattern("EEEE,\nd MMMM", Locale.ENGLISH))
