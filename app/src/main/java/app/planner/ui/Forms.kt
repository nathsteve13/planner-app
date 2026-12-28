package app.planner.ui

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import app.planner.R
import app.planner.core.Checked
import app.planner.core.Percent
import app.planner.core.Problem
import app.planner.core.ProjectDraft
import app.planner.core.Task
import app.planner.core.TaskDraft
import app.planner.core.parseNumber
import app.planner.core.plainNumber
import java.time.DayOfWeek

/** A screen with a Back button, a title and a page that scrolls. */
@Composable
fun Page(title: String, back: () -> Unit, content: @Composable ColumnScope.() -> Unit) {
    Column(Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.statusBars)) {
        Row(
            Modifier.fillMaxWidth().padding(start = 8.dp, end = 14.dp, top = 10.dp, bottom = 4.dp),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton44(PlannerIcons.Back, stringResource(R.string.back), onClick = back)
            Text(title, Modifier.semantics { heading() }, style = MaterialTheme.typography.headlineSmall)
        }
        Column(
            Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(start = Edge, end = Edge, bottom = 28.dp),
            content = content,
        )
    }
}

/** The mistake of the last try, and how often the user tried. */
private class Tries {
    var problem by mutableStateOf<Problem?>(null)
    var count by mutableIntStateOf(0)

    fun <T> check(checked: Checked<T>, good: (T) -> Unit) = when (checked) {
        is Checked.Bad -> {
            problem = checked.problem
            count++
        }
        is Checked.Good -> {
            problem = null
            good(checked.value)
        }
    }
}

@Composable
private fun rememberTries() = remember { Tries() }

@Composable
fun ProjectFormScreen(desk: Desk, id: Long) {
    val old = desk.plan.project(id)
    var draft by rememberSaveable(stateSaver = projectDraftSaver) {
        mutableStateOf(
            old?.let(ProjectDraft::of)
                ?: ProjectDraft(colour = desk.plan.projects.size % ProjectColours.size, start = desk.day, end = desk.day.plusDays(60)),
        )
    }
    val tries = rememberTries()
    var saving by rememberSaveable { mutableStateOf(false) }
    Page(stringResource(if (old == null) R.string.new_project else R.string.edit_project), desk.navigator::back) {
        Field(stringResource(R.string.name), draft.name, hint = stringResource(R.string.name_hint)) { draft = draft.copy(name = it) }
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            DateField(stringResource(R.string.start), draft.start, Modifier.weight(1f)) { draft = draft.copy(start = it) }
            DateField(stringResource(R.string.end), draft.end, Modifier.weight(1f)) { draft = draft.copy(end = it) }
        }
        Field(stringResource(R.string.finished_when), draft.finishedWhen, hint = stringResource(R.string.finished_when_hint), last = true) {
            draft = draft.copy(finishedWhen = it)
        }
        Dim(stringResource(R.string.finished_when_tip), Modifier.padding(top = 6.dp), small = true)
        Label(stringResource(R.string.building_colour))
        ColourChoice(draft.colour) { draft = draft.copy(colour = it) }
        Mistake(tries.problem, tries.count)
        BigButton(stringResource(if (old == null) R.string.create_project else R.string.save_project), Modifier.padding(top = 20.dp)) {
            if (saving) return@BigButton
            tries.check(draft.check(old)) { project ->
                saving = true
                desk.model.save(project) { newId ->
                    if (old == null) desk.navigator.openProject(newId) else desk.navigator.back()
                    desk.say(if (old == null) R.string.project_created else R.string.project_saved)
                }
            }
        }
        if (old != null) {
            BigButton(stringResource(R.string.delete_project), Modifier.padding(top = 8.dp), ButtonKind.Text) { desk.open(Sheet.DeleteProject(id)) }
        }
    }
}

@Composable
private fun ColourChoice(selected: Int, onSelect: (Int) -> Unit) {
    Row(Modifier.fillMaxWidth().selectableGroup()) {
        ProjectColours.forEachIndexed { number, colour ->
            val label = stringResource(R.string.colour_number, number + 1)
            Box(
                Modifier
                    .weight(1f)
                    .clip(RoundedCornerShape(14.dp))
                    .selectable(number == selected, role = Role.RadioButton) { onSelect(number) }
                    .semantics { contentDescription = label }
                    .border(3.dp, if (number == selected) MaterialTheme.colorScheme.onBackground else Color.Transparent, RoundedCornerShape(14.dp))
                    .heightIn(min = 44.dp),
                contentAlignment = Alignment.Center,
            ) { Box(Modifier.size(26.dp).background(colour, RoundedCornerShape(8.dp))) }
        }
    }
}

@Composable
fun TaskFormScreen(desk: Desk, id: Long, projectId: Long) {
    val plan = desk.plan
    val old = plan.task(id)
    val choices = plan.projects.filter { it.confirmedOn == null }
    var draft by rememberSaveable(stateSaver = taskDraftSaver) {
        mutableStateOf(
            old?.let { TaskDraft.of(it, desk.day) } ?: TaskDraft(
                projectId = projectId.takeIf { it != 0L } ?: (choices.find { it.start <= desk.day } ?: choices.firstOrNull())?.id ?: 0,
                date = desk.day,
            ),
        )
    }
    val tries = rememberTries()
    var saving by rememberSaveable { mutableStateOf(false) }
    Page(stringResource(if (old == null) R.string.new_task else R.string.edit_task), desk.navigator::back) {
        Field(stringResource(R.string.task), draft.title, hint = stringResource(R.string.task_hint)) { draft = draft.copy(title = it) }
        if (old == null) {
            Label(stringResource(R.string.project))
            Chips(choices.map { it.name }, { choices[it].id == draft.projectId }) { draft = draft.copy(projectId = choices[it].id) }
            Label(stringResource(R.string.how_often))
            Choice(listOf(stringResource(R.string.once), stringResource(R.string.repeat)), if (draft.repeats) 1 else 0) {
                draft = draft.copy(repeats = it == 1)
            }
        }
        AnimatedContent(draft.repeats, label = "how often") { repeats ->
            Column {
                if (repeats) {
                    Label(stringResource(R.string.days_label))
                    Chips(DayOfWeek.entries.map(::shortName), { DayOfWeek.entries[it] in draft.days }, many = true) {
                        val day = DayOfWeek.entries[it]
                        draft = draft.copy(days = if (day in draft.days) draft.days - day else draft.days + day)
                    }
                } else {
                    DateField(stringResource(R.string.date), draft.date) { draft = draft.copy(date = it) }
                }
            }
        }
        Title(stringResource(R.string.progress), Modifier.padding(top = 26.dp))
        val share = plan.equalShare(draft.projectId, except = id)
        Field(
            stringResource(if (draft.repeats) R.string.contribution_habit else R.string.contribution),
            draft.contribution,
            hint = if (draft.repeats) stringResource(R.string.contribution_habit_hint) else stringResource(R.string.contribution_hint, share.toString()),
            number = true,
            last = true,
        ) { draft = draft.copy(contribution = it) }
        AnimatedVisibility(!draft.repeats) {
            Column {
                Label(stringResource(R.string.has_result))
                Choice(listOf(stringResource(R.string.no), stringResource(R.string.yes_number)), if (draft.hasResult) 1 else 0) {
                    draft = draft.copy(hasResult = it == 1)
                }
                AnimatedVisibility(draft.hasResult) {
                    Column {
                        Field(stringResource(R.string.what_measure), draft.resultName, hint = stringResource(R.string.what_measure_hint)) {
                            draft = draft.copy(resultName = it)
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            Field(stringResource(R.string.my_standard), draft.standard, Modifier.weight(1f), "7", number = true) { draft = draft.copy(standard = it) }
                            Field(stringResource(R.string.if_reached), draft.reached, Modifier.weight(1f), "50", number = true, last = true) { draft = draft.copy(reached = it) }
                        }
                    }
                }
            }
        }
        Preview(draft, share, old, desk)
        AnimatedVisibility(!draft.repeats) {
            Column {
                Label(stringResource(R.string.priority))
                Choice(listOf(stringResource(R.string.normal), stringResource(R.string.top_3)), if (draft.priority) 1 else 0) {
                    draft = draft.copy(priority = it == 1)
                }
            }
        }
        Mistake(tries.problem, tries.count)
        BigButton(stringResource(R.string.save_task), Modifier.padding(top = 18.dp)) {
            if (saving) return@BigButton
            tries.check(draft.check(plan, desk.day)) { task ->
                saving = true
                desk.model.save(task) {
                    desk.navigator.back()
                    desk.say(R.string.task_saved)
                }
            }
        }
        if (old != null) {
            BigButton(stringResource(R.string.delete_task), Modifier.padding(top = 8.dp), ButtonKind.Text) {
                desk.model.delete(old)
                desk.navigator.back()
                desk.sayWithUndo(R.string.task_deleted) { desk.model.bringBack(old) }
            }
        }
    }
}

/** Says in words what the numbers of the form mean. */
@Composable
private fun Preview(draft: TaskDraft, share: Percent, old: Task?, desk: Desk) {
    val project = desk.plan.project(draft.projectId) ?: return
    val part = if (draft.contribution.isBlank()) (if (draft.repeats) Percent.Zero else share) else Percent.parse(draft.contribution)
    val standard = parseNumber(draft.standard)
    val reached = Percent.parse(draft.reached)
    Card(Modifier.padding(top = 14.dp)) {
        if (part == null) {
            Text(stringResource(R.string.preview_not_number), style = MaterialTheme.typography.bodyLarge)
        } else if (draft.repeats) {
            val times = draft.plannedTimes(desk.plan, project, old, desk.day)
            val text = if (part == Percent.Zero || times == 0) {
                stringResource(R.string.preview_habit_xp)
            } else {
                val each = plainNumber(part.thousandths / 1000.0 / times)
                pluralStringResource(R.plurals.preview_habit, times, times, shortDate(project.end, desk.day), each, project.name)
            }
            Text(text, style = MaterialTheme.typography.bodyLarge)
        } else if (!draft.hasResult) {
            Text(stringResource(R.string.preview_once, part.toString(), project.name), style = MaterialTheme.typography.bodyLarge)
        } else if (standard == null || reached == null) {
            Text(stringResource(R.string.preview_missing), style = MaterialTheme.typography.bodyLarge)
        } else {
            val name = draft.resultName.trim().ifEmpty { stringResource(R.string.default_result) }
            ValueRow(stringResource(R.string.preview_below, name, plainNumber(standard)), stringResource(R.string.plus_percent, part.toString()), line = false)
            ValueRow(stringResource(R.string.preview_reached, name, plainNumber(standard)), stringResource(R.string.plus_percent, reached.toString()))
        }
    }
}

/** Buttons for a choice from a list. With [many], more than one can be on. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun Chips(names: List<String>, isOn: (Int) -> Boolean, many: Boolean = false, onTap: (Int) -> Unit) {
    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        names.forEachIndexed { index, name ->
            val on = isOn(index)
            val shape = RoundedCornerShape(13.dp)
            val tap = if (many) {
                Modifier.toggleable(on, role = Role.Checkbox) { onTap(index) }
            } else {
                Modifier.selectable(on, role = Role.RadioButton) { onTap(index) }
            }
            val back by animateColorAsState(
                if (on) MaterialTheme.colorScheme.onBackground else PlannerTheme.colors.soft, label = "chip",
            )
            Box(
                Modifier.clip(shape).background(back).then(tap).heightIn(min = 44.dp).padding(horizontal = 14.dp),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    name,
                    color = if (on) MaterialTheme.colorScheme.background else MaterialTheme.colorScheme.onBackground,
                    style = MaterialTheme.typography.bodyMedium,
                )
            }
        }
    }
}
