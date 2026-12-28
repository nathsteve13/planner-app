package app.planner.core

import java.time.DayOfWeek
import java.time.LocalDate
import java.time.temporal.ChronoUnit

const val XP_TASK = 20
const val XP_STANDARD_REACHED = 40
const val XP_PROJECT = 100
const val MAX_PRIORITIES = 3
const val DAYS_TO_BRING_BACK = 30L

data class Project(
    val id: Long = 0,
    val type: String = "custom",
    val name: String,
    val colour: Int = 0,
    val start: LocalDate,
    val end: LocalDate,
    val finishedWhen: String,
    /** The day when the user said that the final result is true. */
    val confirmedOn: LocalDate? = null,
    val deletedOn: LocalDate? = null,
)

/**
 * One row of the plan. It is one of three things:
 * a task for one [date], a habit with [repeat] days, or one finished day of a habit ([habitId]).
 */
data class Task(
    val id: Long = 0,
    val projectId: Long,
    val title: String,
    /** What the user entered. Null means an equal share. For a habit, this is for all its days together. */
    val contribution: Percent? = null,
    val date: LocalDate? = null,
    val repeat: Set<DayOfWeek> = emptySet(),
    val plannedTimes: Int = 0,
    val priority: Boolean = false,
    val habitId: Long? = null,
    val resultName: String? = null,
    val standard: Double? = null,
    /** The contribution when the result is at or above [standard]. */
    val reached: Percent? = null,
    val result: Double? = null,
    val doneOn: LocalDate? = null,
    /** The equal share at the moment of finishing. It keeps the shares of the other tasks as they were. */
    val shareWhenDone: Percent? = null,
    val earned: Percent? = null,
    val deletedOn: LocalDate? = null,
) {
    val isHabit get() = repeat.isNotEmpty()
    val isDone get() = doneOn != null
    val reachedStandard get() = standard != null && result != null && result >= standard
}

/** Everything the user planned and did, with the rules of docs/rules.md. It never changes: saving makes a new one. */
class Plan(projects: List<Project>, private val rows: List<Task>) {
    private val everyProject = projects
    val projects = projects.filter { it.deletedOn == null }
    val deletedProjects = projects.filter { it.deletedOn != null && it.name.isNotEmpty() }

    private val projectById = this.projects.associateBy { it.id }
    private val rowById = rows.associateBy { it.id }
    private val rowsByProject = rows.filter { it.deletedOn == null && it.projectId in projectById }.groupBy { it.projectId }
    private val daysByHabit = rows.filter { it.habitId != null }.groupBy { it.habitId }

    fun project(id: Long): Project? = projectById[id]

    fun task(id: Long): Task? = rowById[id]?.takeIf { it.deletedOn == null && it.projectId in projectById }

    /** The tasks and habits of a project, without the finished days of its habits. */
    fun tasks(projectId: Long): List<Task> = rowsByProject[projectId].orEmpty().filter { it.habitId == null }

    fun openTasks(projectId: Long): List<Task> =
        tasks(projectId).filter { !it.isDone }.sortedWith(compareBy<Task> { !it.isHabit }.thenBy { it.date }.thenBy { it.id })

    fun finishedTasks(projectId: Long): List<Task> =
        tasks(projectId).filter { it.isDone }.sortedWith(compareByDescending<Task> { it.doneOn }.thenByDescending { it.id })

    // Progress

    fun progress(projectId: Long): Percent =
        minOf(Percent.Full, rowsByProject[projectId].orEmpty().mapNotNull { it.earned }.total())

    fun isFull(projectId: Long) = progress(projectId) >= Percent.Full

    /** The share of one more task without a contribution. [except] is a task that is being edited. */
    fun equalShare(projectId: Long, except: Long? = null): Percent {
        val others = tasks(projectId).filter { it.id != except }
        return divideRest(others, others.count(::waitsForShare) + 1)
    }

    /** What finishing [task] gives when it has no result, or a result below the standard. */
    fun contribution(task: Task): Percent {
        if (task.isHabit) return perDay(task)
        task.contribution?.let { return it }
        task.shareWhenDone?.let { return it }
        val all = tasks(task.projectId)
        return divideRest(all, maxOf(1, all.count(::waitsForShare)))
    }

    /** What all tasks of the project can give together, without good results. */
    fun plannedTotal(projectId: Long): Percent =
        tasks(projectId).map { if (it.isHabit) it.contribution ?: Percent.Zero else contribution(it) }.total()

    fun habitEarned(habitId: Long): Percent = daysByHabit[habitId].orEmpty().mapNotNull { it.earned }.total()

    fun habitDays(habitId: Long): Int = daysByHabit[habitId].orEmpty().size

    private fun waitsForShare(task: Task) =
        !task.isHabit && task.contribution == null && task.shareWhenDone == null

    private fun divideRest(tasks: List<Task>, count: Int): Percent {
        val used = tasks.mapNotNull { it.contribution ?: it.shareWhenDone }.total()
        val rest = maxOf(0, (Percent.Full - used).thousandths)
        return Percent(divideUp(rest, count))
    }

    /** One day of a habit. The last day gives what is left, so all days together give exactly the contribution. */
    private fun perDay(habit: Task): Percent {
        val whole = habit.contribution ?: return Percent.Zero
        if (habit.plannedTimes == 0) return Percent.Zero
        val left = whole - habitEarned(habit.id)
        return Percent(divideUp(whole.thousandths, habit.plannedTimes).coerceAtMost(maxOf(0, left.thousandths)))
    }

    // Today

    fun isDue(task: Task, day: LocalDate): Boolean {
        val project = projectById[task.projectId] ?: return false
        if (task.habitId != null) return false
        if (task.isHabit) return day.dayOfWeek in task.repeat && project.start <= day && project.confirmedOn == null
        return if (task.isDone) task.doneOn == day else task.date == day
    }

    /** The tasks of [day]. The top 3 come first. */
    fun today(day: LocalDate): List<Task> =
        projects.flatMap { tasks(it.id) }.filter { isDue(it, day) }
            .sortedWith(compareBy<Task> { !it.priority }.thenBy { it.isHabit }.thenBy { it.id })

    /** Tasks of an earlier day that are still open. They never move by themselves. */
    fun notFinished(day: LocalDate): List<Task> =
        projects.filter { it.confirmedOn == null }.flatMap { tasks(it.id) }
            .filter { !it.isDone && it.date != null && it.date < day }.sortedBy { it.date }

    /** The row that says that [task] is finished on [day], or null. A habit has one such row for each day. */
    fun doneRow(task: Task, day: LocalDate): Task? =
        if (task.isHabit) daysByHabit[task.id].orEmpty().find { it.doneOn == day } else task.takeIf { it.isDone }

    fun priorities(day: LocalDate, except: Long? = null): Int =
        projects.flatMap { tasks(it.id) }.count { it.priority && it.id != except && it.date == day }

    /** The row to save when the user finishes [task]. */
    fun finish(task: Task, day: LocalDate, result: Double? = null): Task {
        if (task.isHabit) {
            return Task(projectId = task.projectId, title = "", habitId = task.id, doneOn = day, earned = perDay(task))
        }
        val normal = contribution(task)
        val done = task.copy(
            date = minOf(task.date ?: day, day),
            result = result,
            doneOn = day,
            shareWhenDone = if (task.contribution == null) normal else null,
        )
        return done.copy(earned = if (done.reachedStandard) task.reached ?: normal else normal)
    }

    // Game

    /** Deleted rows count too, so XP never goes down. Only undo takes XP back. */
    val xp: Int = rows.filter { it.isDone }.sumOf(::xpOf) + projects.count { it.confirmedOn != null } * XP_PROJECT

    val level: Int = levelOf(xp)

    /** Finished days in a row. One empty day is safe, and two in a row end the streak. */
    fun streak(day: LocalDate): Int {
        val days = rows.mapNotNull { it.doneOn }.filter { it <= day }.toSortedSet(reverseOrder())
        var next = day
        var count = 0
        for (done in days) {
            if (ChronoUnit.DAYS.between(done, next) > 2) break
            next = done
            count++
        }
        return count
    }

    /** Names and texts of things that were deleted too long ago. The numbers stay, because XP must not go down. */
    fun toErase(day: LocalDate): Pair<List<Project>, List<Task>> {
        fun old(deletedOn: LocalDate?) = deletedOn != null && deletedOn.plusDays(DAYS_TO_BRING_BACK) < day
        val gone = everyProject.filter { old(it.deletedOn) }
        val ids = gone.map { it.id }.toSet()
        return gone.filter { it.name.isNotEmpty() }.map { it.copy(name = "", finishedWhen = "") } to
            rows.filter { (old(it.deletedOn) || it.projectId in ids) && (it.title.isNotEmpty() || it.resultName != null) }
                .map { it.copy(title = "", resultName = null) }
    }
}

fun xpOf(done: Task): Int = if (done.reachedStandard) XP_STANDARD_REACHED else XP_TASK

/** The XP where [level] begins: 0, 100, 300, 600 and so on. */
fun xpForLevel(level: Int): Int = 50 * level * (level - 1)

fun levelOf(xp: Int): Int {
    var level = 1
    while (xpForLevel(level + 1) <= xp) level++
    return level
}

/** How many of the [repeat] days are in the period, with both ends. */
fun countDays(repeat: Set<DayOfWeek>, from: LocalDate, to: LocalDate): Int {
    if (to < from) return 0
    val length = ChronoUnit.DAYS.between(from, to) + 1
    val rest = (0 until length % 7).count { from.plusDays(it).dayOfWeek in repeat }
    return (length / 7).toInt() * repeat.size + rest
}

private fun divideUp(value: Int, by: Int) = (value + by - 1) / by
