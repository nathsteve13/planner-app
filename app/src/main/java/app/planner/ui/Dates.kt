package app.planner.ui

import androidx.compose.runtime.Composable
import androidx.compose.ui.res.stringResource
import app.planner.R
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.time.format.TextStyle
import java.util.Locale

// The app is in English for now, so dates are too.

/** Such as "Wednesday, 5 May" on two lines. */
internal fun longDate(day: LocalDate): String = day.format(DateTimeFormatter.ofPattern("EEEE,\nd MMMM", Locale.ENGLISH))

/** Such as "5 May", and "5 May 2028" when it is not in the year of [today]. */
internal fun shortDate(day: LocalDate, today: LocalDate): String =
    day.format(DateTimeFormatter.ofPattern(if (day.year == today.year) "d MMM" else "d MMM yyyy", Locale.ENGLISH))

internal fun fullDate(day: LocalDate): String = day.format(DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH))

internal fun shortName(day: DayOfWeek): String = day.getDisplayName(TextStyle.SHORT, Locale.ENGLISH)

@Composable
internal fun nearDate(day: LocalDate, today: LocalDate): String = when (day) {
    today -> stringResource(R.string.today)
    today.plusDays(1) -> stringResource(R.string.tomorrow)
    today.minusDays(1) -> stringResource(R.string.yesterday)
    else -> shortDate(day, today)
}

@Composable
internal fun repeatText(days: Set<DayOfWeek>): String =
    if (days.size == 7) stringResource(R.string.every_day) else days.sorted().joinToString { shortName(it) }
