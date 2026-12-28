package app.planner.ui

import androidx.compose.runtime.saveable.listSaver
import app.planner.core.ProjectDraft
import app.planner.core.TaskDraft
import java.time.DayOfWeek
import java.time.LocalDate

// Android can close the app in the background. These keep a half-written form.

val projectDraftSaver = listSaver<ProjectDraft, Any>(
    save = { listOf(it.id, it.name, it.colour, it.start.toEpochDay(), it.end.toEpochDay(), it.finishedWhen) },
    restore = {
        ProjectDraft(
            it[0] as Long, it[1] as String, it[2] as Int,
            LocalDate.ofEpochDay(it[3] as Long), LocalDate.ofEpochDay(it[4] as Long), it[5] as String,
        )
    },
)

val taskDraftSaver = listSaver<TaskDraft, Any>(
    save = {
        listOf(
            it.id, it.projectId, it.title, it.repeats, it.days.joinToString(",") { day -> day.name }, it.date.toEpochDay(),
            it.contribution, it.hasResult, it.resultName, it.standard, it.reached, it.priority,
        )
    },
    restore = {
        TaskDraft(
            id = it[0] as Long,
            projectId = it[1] as Long,
            title = it[2] as String,
            repeats = it[3] as Boolean,
            days = (it[4] as String).split(',').filter(String::isNotEmpty).map(DayOfWeek::valueOf).toSet(),
            date = LocalDate.ofEpochDay(it[5] as Long),
            contribution = it[6] as String,
            hasResult = it[7] as Boolean,
            resultName = it[8] as String,
            standard = it[9] as String,
            reached = it[10] as String,
            priority = it[11] as Boolean,
        )
    },
)
