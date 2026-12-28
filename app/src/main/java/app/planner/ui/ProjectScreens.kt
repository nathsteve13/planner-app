package app.planner.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import app.planner.R
import app.planner.core.DAYS_TO_BRING_BACK
import app.planner.core.Percent
import app.planner.core.Project
import app.planner.core.Task
import app.planner.core.plainNumber

/** The Milestones tab. Until milestones arrive in step 2, it lists the projects. */
@Composable
fun ProjectsScreen(desk: Desk) {
    val plan = desk.plan
    val top = WindowInsets.statusBars.asPaddingValues().calculateTopPadding()
    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(start = Edge, end = Edge, top = top + Edge, bottom = 28.dp)) {
        item(key = "title") {
            Text(
                stringResource(R.string.tab_milestones),
                Modifier.padding(bottom = 14.dp).semantics { heading() },
                style = MaterialTheme.typography.headlineMedium,
            )
        }
        if (plan.projects.isEmpty()) {
            item(key = "empty") {
                EmptyMessage(Tab.Milestones) {
                    BigButton(stringResource(R.string.first_project)) { desk.navigator.go(Place(Screen.ProjectForm)) }
                }
            }
        } else {
            item(key = "projects") { Title(stringResource(R.string.projects), Modifier.padding(bottom = 8.dp)) }
            items(plan.projects, key = { it.id }) { ProjectCard(it, desk, Modifier.animateItem()) }
            item(key = "add") {
                BigButton(stringResource(R.string.add_project), Modifier.animateItem().padding(top = 16.dp), ButtonKind.Second) {
                    desk.navigator.go(Place(Screen.ProjectForm))
                }
            }
        }
        if (plan.deletedProjects.isNotEmpty()) {
            item(key = "deleted") { Title(stringResource(R.string.deleted_projects), Modifier.animateItem().padding(top = 32.dp, bottom = 8.dp)) }
            items(plan.deletedProjects, key = { it.id }) { project ->
                Card(Modifier.animateItem().padding(bottom = 10.dp)) {
                    Text(project.name, style = MaterialTheme.typography.bodyMedium)
                    val last = project.deletedOn?.plusDays(DAYS_TO_BRING_BACK)
                    if (last != null) Dim(stringResource(R.string.deleted_left, shortDate(last, desk.day)), small = true)
                    BigButton(stringResource(R.string.bring_back), kind = ButtonKind.Text) { desk.model.bringBack(project) }
                }
            }
        }
    }
}

@Composable
private fun ProjectCard(project: Project, desk: Desk, modifier: Modifier) {
    val progress = desk.plan.progress(project.id)
    val colour = projectColour(project.colour)
    Column(modifier.press(smallest = 0.985f, corner = 4.dp) { desk.navigator.go(Place(Screen.Project, project.id)) }) {
        HorizontalDivider(color = PlannerTheme.colors.line)
        Row(
            Modifier.fillMaxWidth().padding(top = 14.dp, bottom = 9.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            ColourDot(colour)
            Text(project.name, Modifier.weight(1f), style = MaterialTheme.typography.bodyMedium)
            Text(stringResource(R.string.percent, progress.toString()), style = MaterialTheme.typography.titleMedium)
        }
        ProgressBar(progress, colour = colour, waitMillis = 160)
        val state = when {
            project.confirmedOn != null -> stringResource(R.string.result_confirmed)
            project.start > desk.day -> stringResource(R.string.starts, shortDate(project.start, desk.day))
            project.end < desk.day -> stringResource(R.string.late)
            else -> stringResource(R.string.until, shortDate(project.end, desk.day))
        }
        Dim(state, Modifier.padding(top = 7.dp, bottom = 14.dp), small = true)
    }
}

@Composable
fun ProjectScreen(desk: Desk, id: Long) {
    val plan = desk.plan
    // It is null for a moment while the screen closes after the project was deleted.
    val project = plan.project(id) ?: return
    val progress = plan.progress(id)
    val open = plan.openTasks(id)
    val finished = plan.finishedTasks(id)
    val colour = projectColour(project.colour)
    val newTask = { desk.navigator.go(Place(Screen.TaskForm, projectId = id)) }
    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 28.dp)) {
        item(key = "sky") {
            Sky {
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                    IconButton44(PlannerIcons.Back, stringResource(R.string.back), onSky = true, onClick = desk.navigator::back)
                    Text(
                        project.name,
                        Modifier.weight(1f).semantics { heading() },
                        color = PlannerTheme.colors.onSky,
                        style = MaterialTheme.typography.headlineSmall,
                    )
                }
            }
        }
        item(key = "progress") {
            Column(Modifier.padding(horizontal = Edge)) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    CountingText(0.0, progress.thousandths / 1000.0, MaterialTheme.typography.displaySmall) { "$it%" }
                    val once = open.filter { !it.isHabit } + finished
                    Dim(stringResource(R.string.tasks_done, finished.size, once.size), Modifier.weight(1f), align = TextAlign.End)
                }
                ProgressBar(progress, Modifier.padding(top = 9.dp), colour, waitMillis = 160)
            }
        }
        item(key = "goal") {
            Goal(project, desk, Modifier.animateItem().padding(start = Edge, end = Edge, top = 24.dp), newTask)
        }
        if (project.confirmedOn == null) {
            item(key = "tasks") { Title(stringResource(R.string.tasks), Modifier.animateItem().padding(start = Edge, end = Edge, top = 26.dp, bottom = 11.dp)) }
            if (open.isEmpty()) item(key = "none") { Dim(stringResource(R.string.no_open_tasks), Modifier.animateItem().padding(horizontal = Edge)) }
            items(open, key = { it.id }) { task ->
                val date = task.date
                val subtitle = when {
                    task.isHabit -> repeatText(task.repeat)
                    date == null -> ""
                    date < desk.day -> stringResource(R.string.not_finished)
                    else -> nearDate(date, desk.day)
                }
                ListRow(task.title, subtitle, Modifier.animateItem().padding(horizontal = Edge), gainText(task, desk)) {
                    desk.open(Sheet.TaskInfo(task.id))
                }
            }
            item(key = "add") {
                Column(Modifier.animateItem().padding(start = Edge, end = Edge, top = 12.dp)) {
                    val total = plan.plannedTotal(id)
                    val missing = Percent.Full - total
                    if (missing > Percent(500) && (open.isNotEmpty() || finished.isNotEmpty())) {
                        Dim(stringResource(R.string.add_up, total.toString(), missing.toString()), Modifier.padding(bottom = 12.dp), small = true)
                    }
                    BigButton(stringResource(R.string.add_task), kind = ButtonKind.Second, onClick = newTask)
                }
            }
        }
        if (finished.isNotEmpty()) {
            item(key = "finished") { Title(stringResource(R.string.finished), Modifier.animateItem().padding(start = Edge, end = Edge, top = 26.dp, bottom = 11.dp)) }
            items(finished, key = { it.id }) { FinishedRow(it, desk, Modifier.animateItem().padding(horizontal = Edge)) }
        }
        item(key = "edit") {
            BigButton(stringResource(R.string.edit_project), Modifier.animateItem().padding(start = Edge, end = Edge, top = 26.dp), ButtonKind.Text) {
                desk.navigator.go(Place(Screen.ProjectForm, id))
            }
        }
    }
}

/** What finishes the project. At 100% it becomes the question if that is true. */
@Composable
private fun Goal(project: Project, desk: Desk, modifier: Modifier, newTask: () -> Unit) {
    val confirmed = project.confirmedOn != null
    if (desk.plan.isFull(project.id) && !confirmed) {
        Card(modifier, warm = true) {
            Text(stringResource(R.string.full_question), style = MaterialTheme.typography.labelLarge)
            Text(project.finishedWhen, Modifier.padding(top = 2.dp, bottom = 12.dp), style = MaterialTheme.typography.bodyLarge)
            BigButton(stringResource(R.string.yes_true)) {
                desk.model.confirm(project) { desk.open(Sheet.Complete(project.id)) }
            }
            BigButton(stringResource(R.string.not_yet), Modifier.padding(top = 8.dp), ButtonKind.Text, newTask)
        }
    } else {
        Card(modifier) {
            Text(stringResource(if (confirmed) R.string.result_confirmed else R.string.finished_when), style = MaterialTheme.typography.bodyMedium)
            Text(project.finishedWhen, style = MaterialTheme.typography.bodyLarge)
            if (!confirmed) Dim(stringResource(R.string.finished_when_help), Modifier.padding(top = 4.dp), small = true)
        }
    }
}

@Composable
private fun FinishedRow(task: Task, desk: Desk, modifier: Modifier) {
    val date = task.doneOn?.let { shortDate(it, desk.day) }.orEmpty()
    val result = task.result
    val standard = task.standard
    val subtitle = if (result != null && standard != null) {
        val name = task.resultName ?: stringResource(R.string.default_result_small)
        stringResource(R.string.finished_result, date, name, plainNumber(result), plainNumber(standard))
    } else {
        date
    }
    ListRow(
        task.title,
        subtitle,
        modifier,
        stringResource(R.string.plus_percent, (task.earned ?: Percent.Zero).toString()),
        icon = { Icon(PlannerIcons.Check, null, Modifier.size(19.dp), tint = PlannerTheme.colors.good) },
    ) {
        desk.open(Sheet.Done(task.id, before = (desk.plan.progress(task.projectId) - (task.earned ?: Percent.Zero)).coerceAtLeast(Percent.Zero)))
    }
}
