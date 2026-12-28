package app.planner.core

import java.time.LocalDate
import java.time.LocalDateTime
import org.junit.Assert.assertEquals
import org.junit.Test

class PlanningDayTest {
    private fun dayAt(hour: Int, minute: Int) = planningDay(LocalDateTime.of(2027, 5, 6, hour, minute))

    @Test
    fun `just before three in the morning is still yesterday`() {
        assertEquals(LocalDate.of(2027, 5, 5), dayAt(0, 30))
        assertEquals(LocalDate.of(2027, 5, 5), dayAt(2, 59))
    }

    @Test
    fun `a new day starts at three`() {
        assertEquals(LocalDate.of(2027, 5, 6), dayAt(3, 0))
        assertEquals(LocalDate.of(2027, 5, 6), dayAt(23, 59))
    }

    @Test
    fun `the first night of a year belongs to the old year`() {
        assertEquals(LocalDate.of(2026, 12, 31), planningDay(LocalDateTime.of(2027, 1, 1, 1, 0)))
    }
}
