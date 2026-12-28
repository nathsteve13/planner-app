package app.planner.core

import java.time.DayOfWeek
import java.time.LocalDate

/** What is wrong with a form. The app shows one at a time, in simple words. */
enum class Problem {
    NoName, EndBeforeStart, NoFinishedWhen,
    NoTitle, NoProject, BadContribution, NoDays, PastDate, TooManyPriorities, BadStandard, BadReached,
    BadResult,
}

sealed interface Checked<out T> {
    data class Good<T>(val value: T) : Checked<T>
    data class Bad(val problem: Problem) : Checked<Nothing>
}

data class ProjectDraft(
    val id: Long = 0,
    val name: String = "",
    val colour: Int = 0,
    val start: LocalDate,
    val end: LocalDate,
    val finishedWhen: String = "",
) {
    fun check(old: Project? = null): Checked<Project> = when {
        name.isBlank() -> Checked.Bad(Problem.NoName)
        end < start -> Checked.Bad(Problem.EndBeforeStart)
        finishedWhen.isBlank() -> Checked.Bad(Problem.NoFinishedWhen)
        else -> Checked.Good(
            (old ?: Project(name = "", start = start, end = end, finishedWhen = ""))
                .copy(name = name.trim(), colour = colour, start = start, end = end, finishedWhen = finishedWhen.trim()),
        )
    }

    companion object {
        fun of(project: Project) =
            ProjectDraft(project.id, project.name, project.colour, project.start, project.end, project.finishedWhen)
    }
}

/** The task form. Numbers stay text until they are checked, so the user can type freely. */
data class TaskDraft(
    val id: Long = 0,
    val projectId: Long,
    val title: String = "",
    val repeats: Boolean = false,
    val days: Set<DayOfWeek> = DayOfWeek.entries.take(5).toSet(),
    val date: LocalDate,
    val contribution: String = "",
    val hasResult: Boolean = false,
    val resultName: String = "",
    val standard: String = "",
    val reached: String = "",
    val priority: Boolean = false,
) {
    fun check(plan: Plan, today: LocalDate): Checked<Task> {
        val old = plan.task(id)
        val project = plan.project(projectId)
        val part = if (contribution.isBlank()) null else Percent.parse(contribution)
        return when {
            title.isBlank() -> Checked.Bad(Problem.NoTitle)
            project == null -> Checked.Bad(Problem.NoProject)
            contribution.isNotBlank() && part == null -> Checked.Bad(Problem.BadContribution)
            repeats -> if (days.isEmpty()) Checked.Bad(Problem.NoDays) else Checked.Good(habit(plan, project, old, part, today))
            date < today && date != old?.date -> Checked.Bad(Problem.PastDate)
            priority && plan.priorities(date, except = id) >= MAX_PRIORITIES -> Checked.Bad(Problem.TooManyPriorities)
            hasResult && parseNumber(standard) == null -> Checked.Bad(Problem.BadStandard)
            hasResult && Percent.parse(reached) == null -> Checked.Bad(Problem.BadReached)
            else -> Checked.Good(
                Task(
                    id = id,
                    projectId = projectId,
                    title = title.trim(),
                    contribution = part,
                    date = date,
                    priority = priority,
                    resultName = resultName.trim().ifEmpty { null }.takeIf { hasResult },
                    standard = parseNumber(standard).takeIf { hasResult },
                    reached = Percent.parse(reached).takeIf { hasResult },
                ),
            )
        }
    }

    private fun habit(plan: Plan, project: Project, old: Task?, part: Percent?, today: LocalDate) = Task(
        id = id,
        projectId = projectId,
        title = title.trim(),
        contribution = part ?: Percent.Zero,
        repeat = days,
        plannedTimes = plannedTimes(plan, project, old, today),
    )

    /** The number of planned days changes only when the user changes the days, so one day keeps its value. */
    fun plannedTimes(plan: Plan, project: Project, old: Task?, today: LocalDate): Int =
        if (old != null && old.isHabit && old.repeat == days && old.projectId == project.id) {
            old.plannedTimes
        } else {
            (old?.let { plan.habitDays(it.id) } ?: 0) + countDays(days, maxOf(today, project.start), project.end)
        }

    companion object {
        fun of(task: Task, today: LocalDate) = TaskDraft(
            id = task.id,
            projectId = task.projectId,
            title = task.title,
            repeats = task.isHabit,
            days = task.repeat.ifEmpty { DayOfWeek.entries.take(5).toSet() },
            date = task.date ?: today,
            contribution = task.contribution?.takeIf { !task.isHabit || it > Percent.Zero }?.toString().orEmpty(),
            hasResult = task.standard != null,
            resultName = task.resultName.orEmpty(),
            standard = task.standard?.let(::plainNumber).orEmpty(),
            reached = task.reached?.toString().orEmpty(),
            priority = task.priority,
        )
    }
}
