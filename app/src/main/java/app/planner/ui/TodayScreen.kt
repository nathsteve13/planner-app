package app.planner.ui

import androidx.compose.animation.animateColorAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyItemScope
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import app.planner.R
import app.planner.core.Percent
import app.planner.core.Task
import app.planner.core.XP_TASK
import app.planner.core.plainNumber

@Composable
fun TodayScreen(desk: Desk) {
    val plan = desk.plan
    val today = plan.today(desk.day)
    val (top, others) = today.partition { it.priority }
    val late = plan.notFinished(desk.day)
    val left = today.count { plan.doneRow(it, desk.day) == null }
    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 28.dp)) {
        item(key = "sky") {
            Sky {
                Row(Modifier.fillMaxWidth()) {
                    Text(
                        longDate(desk.day),
                        Modifier.weight(1f).semantics { heading() },
                        color = PlannerTheme.colors.onSky,
                        style = MaterialTheme.typography.headlineMedium,
                    )
                    IconButton44(PlannerIcons.Menu, stringResource(R.string.menu), onSky = true) { desk.open(Sheet.Menu) }
                }
                val days = plan.streak(desk.day).let { pluralStringResource(R.plurals.days, it, it) }
                Row(Modifier.padding(top = 12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Pill(stringResource(R.string.level, plan.level)) { desk.open(Sheet.Level) }
                    Pill(days, PlannerIcons.Fire, stringResource(R.string.streak_label, days)) { desk.open(Sheet.Level) }
                }
            }
        }
        if (plan.projects.isEmpty()) {
            item(key = "empty") {
                Box(Modifier.padding(horizontal = Edge)) {
                    EmptyMessage(Tab.Today) {
                        BigButton(stringResource(R.string.first_project)) { desk.navigator.go(Place(Screen.ProjectForm)) }
                    }
                }
            }
            return@LazyColumn
        }
        if (late.isNotEmpty()) section("late", R.string.not_finished, late, desk)
        item(key = "top") {
            Row(Modifier.sectionTitle().animateItem(), verticalAlignment = Alignment.CenterVertically) {
                Title(stringResource(R.string.priorities), Modifier.weight(1f))
                Dim(if (left > 0) stringResource(R.string.tasks_left, left) else if (today.isEmpty()) "" else stringResource(R.string.all_done), small = true)
            }
        }
        if (top.isEmpty()) {
            item(key = "no top") { Dim(stringResource(R.string.no_priority), Modifier.padding(horizontal = Edge).animateItem()) }
        }
        items(top, key = { it.id }) { TodayTask(it, desk) }
        if (others.isNotEmpty()) section("others", if (others.all { it.isHabit }) R.string.every_day else R.string.also_today, others, desk)
    }
}

private fun LazyListScope.section(key: String, title: Int, tasks: List<Task>, desk: Desk) {
    item(key = key) { Title(stringResource(title), Modifier.sectionTitle().animateItem()) }
    items(tasks, key = { it.id }) { TodayTask(it, desk) }
}

private fun Modifier.sectionTitle() = fillMaxWidth().padding(start = Edge, end = Edge, top = 24.dp, bottom = 11.dp)

/** The top of a screen. The page below it starts with round corners. */
@Composable
fun Sky(content: @Composable () -> Unit) {
    Column(Modifier.fillMaxWidth().background(PlannerTheme.colors.sky)) {
        Column(
            Modifier.fillMaxWidth().windowInsetsPadding(WindowInsets.statusBars).padding(horizontal = Edge, vertical = 16.dp),
        ) { content() }
        Spacer(
            Modifier
                .fillMaxWidth()
                .padding(top = 10.dp)
                .height(26.dp)
                .background(MaterialTheme.colorScheme.background, RoundedCornerShape(topStart = 26.dp, topEnd = 26.dp)),
        )
    }
}

@Composable
private fun Pill(text: String, icon: ImageVector? = null, label: String = text, onClick: () -> Unit) {
    Row(
        Modifier
            .press(onClick = onClick)
            .clip(RoundedCornerShape(14.dp))
            .background(PlannerTheme.colors.pill)
            .heightIn(min = 44.dp)
            .padding(horizontal = 13.dp, vertical = 5.dp)
            .semantics(mergeDescendants = true) { contentDescription = label },
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (icon != null) Icon(icon, null, Modifier.size(19.dp), tint = PlannerTheme.colors.onPill)
        Text(text, color = PlannerTheme.colors.onPill, style = MaterialTheme.typography.bodyMedium)
    }
}

@Composable
private fun LazyItemScope.TodayTask(task: Task, desk: Desk) {
    val plan = desk.plan
    val project = plan.project(task.projectId) ?: return
    val done = plan.doneRow(task, desk.day)
    val colour = projectColour(project.colour)
    val back by animateColorAsState(if (done == null) PlannerTheme.colors.soft else Color.Transparent, label = "task")
    val openDone = { row: Task -> desk.open(Sheet.Done(row.id, (plan.progress(project.id) - (row.earned ?: Percent.Zero)).coerceAtLeast(Percent.Zero))) }
    Row(
        Modifier
            .animateItem()
            .padding(start = Edge, end = Edge, bottom = 10.dp)
            .fillMaxWidth()
            .background(back, RoundedCornerShape(18.dp))
            .border(1.5.dp, if (done == null) Color.Transparent else PlannerTheme.colors.line, RoundedCornerShape(18.dp))
            .heightIn(min = 66.dp)
            .padding(end = 14.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        val label = stringResource(if (done == null) R.string.finish_named else R.string.open_result_of, task.title)
        Box(
            Modifier
                .press(corner = 0.dp) { if (done == null) desk.finish(task.id) else openDone(done) }
                .semantics { contentDescription = label }
                .size(58.dp, 62.dp),
            contentAlignment = Alignment.Center,
        ) { CheckBox(done != null, colour) }
        Column(
            Modifier
                .weight(1f)
                .press(smallest = 0.985f, corner = 12.dp) { if (done == null) desk.open(Sheet.TaskInfo(task.id)) else openDone(done) }
                .padding(vertical = 10.dp, horizontal = 2.dp),
        ) {
            Text(
                task.title,
                color = if (done == null) MaterialTheme.colorScheme.onBackground else PlannerTheme.colors.dim,
                textDecoration = if (done == null) null else TextDecoration.LineThrough,
                style = MaterialTheme.typography.bodyMedium,
            )
            Dim(underTitle(task, project.name, desk), small = true)
        }
        Text(
            if (done == null) gainText(task, desk) else done.earned?.takeIf { it > Percent.Zero }?.let { stringResource(R.string.plus_percent, it.toString()) } ?: stringResource(R.string.done),
            Modifier.padding(start = 8.dp),
            color = PlannerTheme.colors.dim,
            style = MaterialTheme.typography.labelMedium,
        )
    }
}

@Composable
private fun underTitle(task: Task, project: String, desk: Desk): String {
    val standard = task.standard
    val result = task.result
    val date = task.date
    return when {
        result != null -> stringResource(R.string.with_result, project, task.resultName ?: stringResource(R.string.default_result_small), plainNumber(result))
        !task.isDone && date != null && date < desk.day -> stringResource(R.string.planned_for, project, nearDate(date, desk.day))
        standard != null -> stringResource(R.string.with_standard, project, plainNumber(standard))
        else -> project
    }
}

/** What finishing this task gives, such as "+25%", "+25 or 50%" or "+20 XP". */
@Composable
fun gainText(task: Task, desk: Desk): String {
    val normal = desk.plan.contribution(task)
    val reached = task.reached
    return when {
        reached != null -> stringResource(R.string.plus_percent_or, normal.toString(), reached.toString())
        normal > Percent.Zero -> stringResource(R.string.plus_percent, normal.toString())
        else -> stringResource(R.string.plus_xp, XP_TASK)
    }
}
