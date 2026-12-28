package app.planner.core

import java.time.LocalDate
import java.time.LocalDateTime

/** A day ends at 03:00, so a task finished at 00:30 still counts for the day before. */
const val DAY_ENDS_AT_HOUR = 3

/** The day that the user is planning at the time [now]. */
fun planningDay(now: LocalDateTime): LocalDate = now.minusHours(DAY_ENDS_AT_HOUR.toLong()).toLocalDate()
