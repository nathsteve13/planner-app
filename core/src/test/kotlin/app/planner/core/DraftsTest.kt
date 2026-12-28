package app.planner.core

import java.time.DayOfWeek
import java.time.LocalDate
import org.junit.Assert.assertEquals
import org.junit.Test

class DraftsTest {
    private val day = LocalDate.of(2027, 5, 5)
    private val project = Project(id = 1, name = "Run", start = day, end = day.plusDays(13), finishedWhen = "Done")
    private val plan = Plan(listOf(project), emptyList())
    private val draft = TaskDraft(projectId = 1, title = " Easy run ", date = day)

    private fun problem(draft: TaskDraft, plan: Plan = this.plan) = (draft.check(plan, day) as Checked.Bad).problem
    private fun good(draft: TaskDraft, plan: Plan = this.plan) = (draft.check(plan, day) as Checked.Good).value

    @Test
    fun `a task needs a title, a project and a date that has not passed`() {
        assertEquals(Problem.NoTitle, problem(draft.copy(title = " ")))
        assertEquals(Problem.NoProject, problem(draft.copy(projectId = 5)))
        assertEquals(Problem.PastDate, problem(draft.copy(date = day.minusDays(1))))
        assertEquals("Easy run", good(draft).title)
    }

    @Test
    fun `an old date stays allowed when the task is edited`() {
        val old = Task(id = 4, projectId = 1, title = "Late", date = day.minusDays(3))
        good(TaskDraft.of(old, day).copy(title = "Still late"), Plan(listOf(project), listOf(old)))
    }

    @Test
    fun `numbers can have a comma and must be from 0 to 100`() {
        assertEquals("12.5", good(draft.copy(contribution = "12,5")).contribution.toString())
        assertEquals(null, good(draft).contribution)
        for (wrong in listOf("abc", "-1", "101", "NaN")) assertEquals(Problem.BadContribution, problem(draft.copy(contribution = wrong)))
    }

    @Test
    fun `a result needs a standard and what reaching it gives`() {
        val withResult = draft.copy(hasResult = true, standard = "7", reached = "50")
        assertEquals(7.0, good(withResult).standard!!, 0.0)
        assertEquals(Problem.BadStandard, problem(withResult.copy(standard = "")))
        assertEquals(Problem.BadReached, problem(withResult.copy(reached = "150")))
        assertEquals(null, good(withResult.copy(hasResult = false)).standard)
    }

    @Test
    fun `a day has at most 3 priorities`() {
        val three = Plan(listOf(project), (1L..3L).map { Task(id = it, projectId = 1, title = "T", date = day, priority = true) })
        assertEquals(Problem.TooManyPriorities, problem(draft.copy(priority = true), three))
        good(draft.copy(priority = true, date = day.plusDays(1)), three)
        good(draft.copy(id = 3, priority = true), three)
    }

    @Test
    fun `a habit counts its days until the project ends`() {
        val habit = draft.copy(repeats = true, days = setOf(DayOfWeek.WEDNESDAY, DayOfWeek.SUNDAY), contribution = "40")
        assertEquals(4, good(habit).plannedTimes)
        assertEquals(Problem.NoDays, problem(habit.copy(days = emptySet())))
        assertEquals(Percent.Zero, good(habit.copy(contribution = "")).contribution)
    }

    @Test
    fun `editing the name of a habit keeps the value of one day`() {
        val old = Task(id = 2, projectId = 1, title = "Run", contribution = Percent(40_000), repeat = setOf(DayOfWeek.WEDNESDAY), plannedTimes = 80)
        val withHabit = Plan(listOf(project), listOf(old))
        assertEquals(80, good(TaskDraft.of(old, day).copy(title = "Walk"), withHabit).plannedTimes)
        assertEquals(2, good(TaskDraft.of(old, day).copy(days = setOf(DayOfWeek.FRIDAY)), withHabit).plannedTimes)
    }

    @Test
    fun `a project needs a name, a result and dates in the right order`() {
        val form = ProjectDraft(name = "Run", start = day, end = day, finishedWhen = "I finish the race")
        fun wrong(draft: ProjectDraft) = (draft.check() as Checked.Bad).problem
        assertEquals("Run", (form.check() as Checked.Good).value.name)
        assertEquals(Problem.NoName, wrong(form.copy(name = "")))
        assertEquals(Problem.NoFinishedWhen, wrong(form.copy(finishedWhen = " ")))
        assertEquals(Problem.EndBeforeStart, wrong(form.copy(end = day.minusDays(1))))
    }
}
