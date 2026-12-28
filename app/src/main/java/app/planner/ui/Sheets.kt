package app.planner.ui

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.spring
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.Saver
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.planner.R
import app.planner.core.Percent
import app.planner.core.Problem
import app.planner.core.XP_PROJECT
import app.planner.core.XP_STANDARD_REACHED
import app.planner.core.XP_TASK
import app.planner.core.parseNumber
import app.planner.core.plainNumber
import app.planner.core.xpForLevel
import app.planner.core.xpOf
import app.planner.data.Finished
import kotlinx.coroutines.launch

/** What can slide up over a screen. */
sealed interface Sheet {
    data object Add : Sheet
    data object Menu : Sheet
    data object Level : Sheet
    data object Restore : Sheet
    data class TaskInfo(val taskId: Long) : Sheet
    data class Result(val taskId: Long) : Sheet
    data class Done(val rowId: Long, val before: Percent, val newLevel: Int? = null) : Sheet {
        constructor(finished: Finished) : this(finished.rowId, finished.progressBefore, finished.newLevel)
    }
    data class Complete(val projectId: Long) : Sheet
    data class DeleteProject(val projectId: Long) : Sheet

    companion object {
        val Saver = Saver<Sheet?, String>(
            save = {
                when (it) {
                    null -> ""
                    Add -> "add"
                    Menu -> "menu"
                    Level -> "level"
                    // The checked file is only in memory, so the user chooses it again.
                    Restore -> ""
                    is TaskInfo -> "task/${it.taskId}"
                    is Result -> "result/${it.taskId}"
                    is Done -> "done/${it.rowId}/${it.before.thousandths}"
                    is Complete -> "complete/${it.projectId}"
                    is DeleteProject -> "delete/${it.projectId}"
                }
            },
            restore = { text ->
                val part = text.split('/')
                when (part[0]) {
                    "add" -> Add
                    "menu" -> Menu
                    "level" -> Level
                    "task" -> TaskInfo(part[1].toLong())
                    "result" -> Result(part[1].toLong())
                    "done" -> Done(part[1].toLong(), Percent(part[2].toInt()))
                    "complete" -> Complete(part[1].toLong())
                    "delete" -> DeleteProject(part[1].toLong())
                    else -> null
                }
            },
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun Sheets(desk: Desk, sheet: Sheet?, onChange: (Sheet?) -> Unit) {
    val current = sheet ?: return
    val state = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val scope = rememberCoroutineScope()
    // The sheet slides away, and what comes next starts at the same time.
    val close = { next: () -> Unit ->
        next()
        scope.launch { state.hide() }.invokeOnCompletion { if (!state.isVisible) onChange(null) }
        Unit
    }
    ModalBottomSheet(
        onDismissRequest = { onChange(null) },
        sheetState = state,
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
        containerColor = MaterialTheme.colorScheme.background,
    ) {
        Box {
            AnimatedContent(current, contentKey = { it }, label = "sheet") { shown ->
                Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(start = Edge, end = Edge, bottom = 20.dp)) {
                    when (shown) {
                        Sheet.Add -> AddSheet(desk, close)
                        Sheet.Menu -> MenuSheet(desk, close)
                        Sheet.Level -> LevelSheet(desk)
                        Sheet.Restore -> RestoreSheet(desk, close)
                        is Sheet.TaskInfo -> TaskSheet(desk, shown.taskId, close)
                        is Sheet.Result -> ResultSheet(desk, shown.taskId, onChange, close)
                        is Sheet.Done -> DoneSheet(desk, shown, onChange, close)
                        is Sheet.Complete -> CompleteSheet(desk, shown.projectId, close)
                        is Sheet.DeleteProject -> DeleteProjectSheet(desk, shown.projectId, close)
                    }
                }
            }
            if (current is Sheet.Complete || (current as? Sheet.Done)?.newLevel != null) {
                Confetti(Modifier.matchParentSize(), waitMillis = 700)
            }
        }
    }
}

@Composable
private fun SheetTitle(text: String) =
    Text(text, Modifier.semantics { heading() }, style = MaterialTheme.typography.headlineMedium)

@Composable
private fun AddSheet(desk: Desk, close: (() -> Unit) -> Unit) {
    SheetTitle(stringResource(R.string.add))
    Column(Modifier.padding(top = 8.dp)) {
        if (desk.plan.projects.any { it.confirmedOn == null }) {
            ListRow(stringResource(R.string.task), stringResource(R.string.add_task_text)) {
                val here = desk.navigator.place
                val project = if (here.screen == Screen.Project && desk.plan.project(here.id)?.confirmedOn == null) here.id else 0
                close { desk.navigator.go(Place(Screen.TaskForm, projectId = project)) }
            }
        }
        ListRow(stringResource(R.string.project), stringResource(R.string.add_project_text)) {
            close { desk.navigator.go(Place(Screen.ProjectForm)) }
        }
    }
}

@Composable
private fun MenuSheet(desk: Desk, close: (() -> Unit) -> Unit) {
    val context = LocalContext.current
    val version = remember { context.packageManager.getPackageInfo(context.packageName, 0).versionName.orEmpty() }
    SheetTitle(stringResource(R.string.menu))
    ListRow(stringResource(R.string.backup), stringResource(R.string.backup_text), Modifier.padding(top = 8.dp)) {
        close { desk.navigator.go(Place(Screen.Backup)) }
    }
    Dim(stringResource(R.string.version, version), Modifier.padding(top = 12.dp), small = true)
}

@Composable
private fun LevelSheet(desk: Desk) {
    val plan = desk.plan
    val start = xpForLevel(plan.level)
    val size = xpForLevel(plan.level + 1) - start
    val inside = plan.xp - start
    SheetTitle(stringResource(R.string.level, plan.level))
    Dim(stringResource(R.string.xp_to_level, inside, size, plan.level + 1), Modifier.padding(top = 6.dp, bottom = 12.dp))
    ProgressBar(Percent((inside * 100_000L / size).toInt()), waitMillis = 200)
    Column(Modifier.padding(top = 20.dp)) {
        val days = plan.streak(desk.day)
        ValueRow(stringResource(R.string.streak), pluralStringResource(R.plurals.days, days, days), line = false)
        ValueRow(stringResource(R.string.xp_task), stringResource(R.string.xp_amount, XP_TASK))
        ValueRow(stringResource(R.string.xp_standard), stringResource(R.string.xp_amount, XP_STANDARD_REACHED))
        ValueRow(stringResource(R.string.xp_project), stringResource(R.string.xp_amount, XP_PROJECT))
    }
    Dim(stringResource(R.string.level_help), Modifier.padding(top = 12.dp))
}

@Composable
private fun TaskSheet(desk: Desk, id: Long, close: (() -> Unit) -> Unit) {
    val plan = desk.plan
    val task = plan.task(id) ?: return
    val project = plan.project(task.projectId) ?: return
    val normal = plan.contribution(task)
    val standard = task.standard
    val reached = task.reached
    val name = task.resultName ?: stringResource(R.string.default_result)
    SheetTitle(task.title)
    val time = if (task.isHabit) repeatText(task.repeat) else task.date?.let { nearDate(it, desk.day) }.orEmpty()
    Dim("${project.name}, $time", Modifier.padding(top = 6.dp, bottom = 18.dp))
    if (standard != null && reached != null) {
        ValueRow(stringResource(R.string.preview_below, name, plainNumber(standard)), stringResource(R.string.plus_percent, normal.toString()), line = false)
        ValueRow(stringResource(R.string.preview_reached, name, plainNumber(standard)), stringResource(R.string.plus_percent, reached.toString()))
    } else if (normal > Percent.Zero) {
        ValueRow(stringResource(if (task.isHabit) R.string.each_time_adds else R.string.finishing_adds), stringResource(R.string.plus_percent, normal.toString()), line = false)
    }
    val whole = task.contribution
    if (task.isHabit && whole != null && whole > Percent.Zero) {
        ValueRow(stringResource(R.string.whole_habit), stringResource(R.string.habit_of, plan.habitEarned(id).toString(), whole.toString()))
    }
    Column(Modifier.padding(top = 18.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        val canFinish = plan.doneRow(task, desk.day) == null && (!task.isHabit || plan.isDue(task, desk.day))
        if (canFinish) {
            BigButton(stringResource(if (standard != null) R.string.finish_with_result else R.string.finish_now)) { desk.finish(id) }
        } else if (task.isHabit && !plan.isDue(task, desk.day)) {
            Dim(stringResource(R.string.not_today), Modifier.fillMaxWidth(), align = TextAlign.Center)
        }
        BigButton(stringResource(R.string.edit_task), kind = ButtonKind.Second) { close { desk.navigator.go(Place(Screen.TaskForm, id)) } }
        if (desk.navigator.place != Place(Screen.Project, project.id)) {
            BigButton(stringResource(R.string.open_project), kind = ButtonKind.Text) { close { desk.navigator.go(Place(Screen.Project, project.id)) } }
        }
    }
}

@Composable
private fun ColumnScope.ResultSheet(desk: Desk, id: Long, onChange: (Sheet?) -> Unit, close: (() -> Unit) -> Unit) {
    val plan = desk.plan
    val task = plan.task(id) ?: return
    val standard = task.standard ?: return
    val name = task.resultName ?: stringResource(R.string.default_result_small)
    var text by rememberSaveable { mutableStateOf(task.result?.let(::plainNumber).orEmpty()) }
    var tries by remember { mutableIntStateOf(0) }
    val result = parseNumber(text)
    SheetTitle(task.title)
    Field(stringResource(R.string.your_result, name.lowercase()), text, number = true, last = true) { text = it }
    val normal = task.contribution ?: task.shareWhenDone ?: plan.contribution(task)
    ResultLine(stringResource(R.string.preview_below, name, plainNumber(standard)), normal, on = result != null && result < standard)
    ResultLine(stringResource(R.string.preview_reached, name, plainNumber(standard)), task.reached ?: normal, on = result != null && result >= standard)
    Mistake(Problem.BadResult.takeIf { tries > 0 && result == null }, tries)
    BigButton(stringResource(R.string.save_result), Modifier.padding(top = 18.dp)) {
        if (result == null) tries++ else desk.model.finish(id, result, again = task.isDone) { onChange(Sheet.Done(it)) }
    }
    if (!task.isDone) BigButton(stringResource(R.string.not_finished_yet), Modifier.padding(top = 8.dp), ButtonKind.Text) { close {} }
}

/** One of the two outcomes. The one that fits the typed result lights up. */
@Composable
private fun ResultLine(text: String, gives: Percent, on: Boolean) {
    val back by animateColorAsState(if (on) MaterialTheme.colorScheme.primary else PlannerTheme.colors.soft, label = "result")
    val front = if (on) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.onBackground
    Row(
        Modifier.fillMaxWidth().padding(top = 8.dp).background(back, RoundedCornerShape(14.dp)).padding(14.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text(text, Modifier.weight(1f), color = front, style = MaterialTheme.typography.bodyLarge)
        Text(stringResource(R.string.plus_percent, gives.toString()), color = front, style = MaterialTheme.typography.titleMedium)
    }
}

@Composable
private fun DoneSheet(desk: Desk, sheet: Sheet.Done, onChange: (Sheet?) -> Unit, close: (() -> Unit) -> Unit) {
    val plan = desk.plan
    val row = plan.task(sheet.rowId) ?: return
    val task = row.habitId?.let(plan::task) ?: row
    val project = plan.project(row.projectId) ?: return
    val earned = row.earned ?: Percent.Zero
    val now = plan.progress(project.id)
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        SheetTitle(if (earned > Percent.Zero) stringResource(R.string.plus_percent, earned.toString()) else stringResource(R.string.plus_xp, xpOf(row)))
        Dim(task.title, Modifier.weight(1f), align = TextAlign.End)
    }
    val result = row.result
    val standard = row.standard
    if (result != null && standard != null) {
        val name = row.resultName ?: stringResource(R.string.default_result)
        Text("$name ${plainNumber(result)}", Modifier.padding(top = 8.dp), style = MaterialTheme.typography.bodyMedium)
        val text = if (row.reachedStandard) {
            stringResource(R.string.result_reached, plainNumber(standard))
        } else {
            stringResource(R.string.result_below, plainNumber(standard), earned.toString())
        }
        Text(text, style = MaterialTheme.typography.bodyLarge)
    }
    if (earned > Percent.Zero) Dim(stringResource(R.string.plus_xp, xpOf(row)), Modifier.padding(top = 4.dp))
    // A habit without a % of its own gives only XP, so there is no progress to show.
    if (earned > Percent.Zero) {
        Row(Modifier.padding(top = 18.dp, bottom = 8.dp), horizontalArrangement = Arrangement.spacedBy(5.dp), verticalAlignment = Alignment.CenterVertically) {
            Text(project.name, Modifier.weight(1f), style = MaterialTheme.typography.bodyMedium)
            Dim(stringResource(R.string.percent_change, sheet.before.toString()))
            CountingText(sheet.before.thousandths / 1000.0, now.thousandths / 1000.0, MaterialTheme.typography.titleMedium, waitMillis = 450) { "$it%" }
        }
        ProgressBar(now, colour = projectColour(project.colour), before = sheet.before, waitMillis = 450)
    }
    if (sheet.newLevel != null) NewLevel(sheet.newLevel)
    Column(Modifier.padding(top = 20.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        if (plan.isFull(project.id) && project.confirmedOn == null) {
            BigButton(stringResource(R.string.see_finished_project)) {
                close { if (desk.navigator.place != Place(Screen.Project, project.id)) desk.navigator.go(Place(Screen.Project, project.id)) }
            }
        } else {
            BigButton(stringResource(R.string.keep_going)) { close {} }
        }
        // A confirmed project is finished, so its tasks stay as they are.
        if (project.confirmedOn == null) {
            if (standard != null) BigButton(stringResource(R.string.change_result), kind = ButtonKind.Second) { onChange(Sheet.Result(row.id)) }
            BigButton(stringResource(R.string.undo_finish), kind = ButtonKind.Text) {
                close {
                    desk.model.undo(row)
                    desk.say(R.string.undone)
                }
            }
        }
    }
}

/** The number turns into its place. */
@Composable
private fun NewLevel(level: Int) {
    val size = remember { Animatable(0f) }
    LaunchedEffect(Unit) {
        motionPause(700)
        size.animateTo(1f, spring(dampingRatio = 0.45f, stiffness = 260f))
    }
    Card(Modifier.padding(top = 18.dp), warm = true) {
        Row(horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically) {
            Box(
                Modifier
                    .graphicsLayer {
                        scaleX = size.value
                        scaleY = size.value
                        rotationZ = (size.value - 1) * 90
                    }
                    .background(Gold, RoundedCornerShape(15.dp))
                    .size(52.dp),
                contentAlignment = Alignment.Center,
            ) { Text(level.toString(), color = OnGold, style = MaterialTheme.typography.headlineSmall) }
            Column(Modifier.weight(1f)) {
                Text(stringResource(R.string.new_level), style = MaterialTheme.typography.labelLarge)
                Text(stringResource(R.string.new_level_text, level), style = MaterialTheme.typography.bodySmall)
            }
        }
    }
}

@Composable
private fun CompleteSheet(desk: Desk, id: Long, close: (() -> Unit) -> Unit) {
    val project = desk.plan.project(id) ?: return
    SheetTitle(stringResource(R.string.project_complete, project.name))
    Text(stringResource(R.string.project_complete_text, project.finishedWhen.trimEnd('.')), Modifier.padding(top = 8.dp, bottom = 18.dp), style = MaterialTheme.typography.bodyLarge)
    BigButton(stringResource(R.string.back_to_today)) { close { desk.navigator.tab(Tab.Today) } }
}

@Composable
private fun DeleteProjectSheet(desk: Desk, id: Long, close: (() -> Unit) -> Unit) {
    val project = desk.plan.project(id) ?: return
    SheetTitle(stringResource(R.string.delete_project_title, project.name))
    Dim(stringResource(R.string.delete_project_text), Modifier.padding(top = 8.dp, bottom = 18.dp))
    BigButton(stringResource(R.string.delete_project)) {
        close {
            desk.navigator.tab(Tab.Milestones)
            desk.model.delete(project)
            desk.sayWithUndo(R.string.project_deleted) { desk.model.bringBack(project) }
        }
    }
    BigButton(stringResource(R.string.keep_it), Modifier.padding(top = 8.dp), ButtonKind.Text) { close {} }
}

@Composable
private fun RestoreSheet(desk: Desk, close: (() -> Unit) -> Unit) {
    val waiting by desk.model.backupToRestore.collectAsStateWithLifecycle()
    // It stays on the sheet while the sheet slides away after the restore.
    val backup = remember { waiting } ?: return
    val export = rememberExport(desk)
    SheetTitle(stringResource(R.string.restore_title))
    Dim(stringResource(R.string.restore_text), Modifier.padding(top = 8.dp, bottom = 14.dp))
    ValueRow(stringResource(R.string.made_on), fullDate(backup.day), line = false)
    ValueRow(stringResource(R.string.projects), backup.projects.count { it.deletedOn == null }.toString())
    ValueRow(stringResource(R.string.tasks), backup.tasks.count { it.deletedOn == null && it.habitId == null }.toString())
    Column(Modifier.padding(top = 18.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        BigButton(stringResource(R.string.export_first), kind = ButtonKind.Second, onClick = export)
        BigButton(stringResource(R.string.restore_now)) {
            desk.model.restore(backup) {
                close {
                    desk.navigator.tab(Tab.Today)
                    desk.say(R.string.restored)
                }
            }
        }
    }
}
