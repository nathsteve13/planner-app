package app.planner.core

import java.time.DayOfWeek
import java.time.LocalDate
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class PlanTest {
    private val day = LocalDate.of(2027, 5, 5) // a Wednesday
    private val exam = Project(id = 1, name = "Spanish exam", start = day, end = day.plusDays(100), finishedWhen = "I pass")

    private fun percent(value: Double) = Percent((value * 1000).toInt())
    private fun test(id: Long, standard: Double? = 7.0) = Task(
        id = id, projectId = 1, title = "Practice exam $id", date = day,
        standard = standard, reached = standard?.let { percent(50.0) },
    )
    private val four = (1L..4L).map { test(it) }

    private fun plan(tasks: List<Task>, project: Project = exam) = Plan(listOf(project), tasks)
    private fun List<Task>.with(row: Task) = filter { it.id != row.id } + row

    @Test
    fun `4 tasks without a contribution give 25 percent each`() {
        assertEquals(List(4) { "25" }, four.map { plan(four).contribution(it).toString() })
    }

    @Test
    fun `a result above the standard gives 50 percent and the others keep 25`() {
        val done = plan(four).finish(four[0], day, 8.5)
        val after = plan(four.with(done))
        assertEquals("50", after.progress(1).toString())
        assertEquals("25", after.contribution(four[1]).toString())
        assertEquals(40, after.xp)
    }

    @Test
    fun `a result at the standard counts as reached`() {
        assertEquals("50", plan(four).finish(four[0], day, 7.0).earned.toString())
    }

    @Test
    fun `a result below the standard gives the normal 25 percent`() {
        val after = plan(four.with(plan(four).finish(four[0], day, 6.5)))
        assertEquals("25", after.progress(1).toString())
        assertEquals(20, after.xp)
    }

    @Test
    fun `adding a task never lowers the project`() {
        val tasks = four.with(plan(four).finish(four[0], day, 6.0))
        val after = plan(tasks + test(5) + test(6))
        assertEquals("25", after.progress(1).toString())
        assertEquals("15", after.contribution(tasks.first { it.id == 2L }).toString())
    }

    @Test
    fun `3 equal tasks reach exactly 100 percent`() {
        var tasks = (1L..3L).map { test(it, standard = null) }
        for (id in 1L..3L) tasks = tasks.with(plan(tasks).finish(tasks.first { it.id == id }, day))
        assertEquals(Percent.Full, plan(tasks).progress(1))
        assertTrue(plan(tasks).isFull(1))
    }

    @Test
    fun `a project stops at 100 percent`() {
        var tasks = four
        for (id in 1L..3L) tasks = tasks.with(plan(tasks).finish(tasks.first { it.id == id }, day, 9.0))
        assertEquals("100", plan(tasks).progress(1).toString())
    }

    @Test
    fun `a habit divides one percentage over all its planned days and ends exactly on it`() {
        val habit = Task(id = 9, projectId = 1, title = "Easy run", contribution = percent(40.0), repeat = DayOfWeek.entries.toSet(), plannedTimes = 81)
        var rows = listOf(habit)
        repeat(81) { rows = rows + plan(rows).finish(habit, day.plusDays(it.toLong())).copy(id = 100L + it) }
        assertEquals("0.5", plan(listOf(habit)).contribution(habit).toString())
        assertEquals(percent(40.0), plan(rows).progress(1))
    }

    @Test
    fun `a habit with 0 percent gives only XP`() {
        val habit = Task(id = 9, projectId = 1, title = "Words", contribution = Percent.Zero, repeat = setOf(DayOfWeek.WEDNESDAY), plannedTimes = 10)
        val after = plan(listOf(habit, plan(listOf(habit)).finish(habit, day).copy(id = 10)))
        assertEquals(Percent.Zero, after.progress(1))
        assertEquals(20, after.xp)
    }

    @Test
    fun `a habit appears on its days and can be finished once a day`() {
        val habit = Task(id = 9, projectId = 1, title = "Words", repeat = setOf(DayOfWeek.WEDNESDAY, DayOfWeek.FRIDAY))
        val before = plan(listOf(habit))
        assertEquals(listOf(habit), before.today(day))
        assertTrue(before.today(day.plusDays(1)).isEmpty())
        assertTrue(before.today(day.minusDays(7)).isEmpty()) // the project has not started
        val after = plan(listOf(habit, before.finish(habit, day).copy(id = 10)))
        assertEquals(10L, after.doneRow(habit, day)?.id)
        assertNull(after.doneRow(habit, day.plusDays(2)))
        assertEquals(listOf(habit), after.tasks(1))
    }

    @Test
    fun `an open task stays on its own day`() {
        val plan = plan(four)
        assertTrue(plan.today(day.plusDays(1)).isEmpty())
        assertEquals(4, plan.notFinished(day.plusDays(1)).size)
    }

    @Test
    fun `a confirmed project gives 100 XP`() {
        assertEquals(100, plan(emptyList(), exam.copy(confirmedOn = day)).xp)
    }

    @Test
    fun `deleting never takes XP away`() {
        val tasks = four.with(plan(four).finish(four[0], day, 8.5))
        assertEquals(40, plan(tasks, exam.copy(deletedOn = day)).xp)
        val taskDeleted = plan(tasks.map { it.copy(deletedOn = day) })
        assertEquals(40, taskDeleted.xp)
        assertEquals(Percent.Zero, taskDeleted.progress(1))
    }

    @Test
    fun `a deleted project can come back for 30 days and then loses its texts`() {
        val deleted = plan(four, exam.copy(deletedOn = day))
        assertEquals(1, deleted.deletedProjects.size)
        assertTrue(deleted.projects.isEmpty())
        assertTrue(deleted.toErase(day.plusDays(30)).first.isEmpty())
        val (projects, tasks) = deleted.toErase(day.plusDays(31))
        assertEquals("", projects.single().name)
        assertTrue(tasks.size == 4 && tasks.all { it.title.isEmpty() })
        assertTrue(Plan(projects, tasks).deletedProjects.isEmpty())
    }

    @Test
    fun `levels need 100 XP and then 200 XP more`() {
        assertEquals(listOf(1, 1, 2, 2, 3), listOf(0, 99, 100, 299, 300).map(::levelOf))
    }

    @Test
    fun `one zero day keeps the streak and two end it`() {
        fun streak(vararg daysAgo: Long) =
            plan(daysAgo.map { Task(id = it + 1, projectId = 1, title = "", doneOn = day.minusDays(it)) }).streak(day)
        assertEquals(3, streak(0, 1, 2))
        assertEquals(3, streak(0, 2, 4))
        assertEquals(2, streak(2, 3)) // yesterday was empty, and today is not over
        assertEquals(0, streak(3, 4)) // two zero days
        assertEquals(1, streak(0, 3))
    }

    @Test
    fun `days of a habit are counted with both ends`() {
        val week = setOf(DayOfWeek.MONDAY, DayOfWeek.WEDNESDAY)
        assertEquals(1, countDays(week, day, day))
        assertEquals(4, countDays(week, day, day.plusDays(12)))
        assertEquals(5, countDays(week, day, day.plusDays(14)))
        assertEquals(0, countDays(week, day, day.minusDays(1)))
    }

    @Test
    fun `the top 3 come first`() {
        val tasks = listOf(test(1), test(2).copy(priority = true))
        assertEquals(listOf(2L, 1L), plan(tasks).today(day).map { it.id })
        assertFalse(plan(tasks).isDue(tasks[0], day.plusDays(1)))
    }
}
