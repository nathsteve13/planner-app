package app.planner.core

import java.math.BigDecimal
import java.math.RoundingMode

/** A part of a project, saved as a whole number so that adding never loses anything: 1,000 is 1%. */
@JvmInline
value class Percent(val thousandths: Int) : Comparable<Percent> {
    operator fun plus(other: Percent) = Percent(thousandths + other.thousandths)
    operator fun minus(other: Percent) = Percent(thousandths - other.thousandths)
    override fun compareTo(other: Percent) = thousandths.compareTo(other.thousandths)

    /** Such as "25" or "12.5", without the % sign. */
    override fun toString(): String = plainNumber(thousandths / 1000.0)

    companion object {
        val Zero = Percent(0)
        val Full = Percent(100_000)

        /** Null when the text is not a number from 0 to 100. */
        fun parse(text: String): Percent? =
            parseNumber(text)?.takeIf { it in 0.0..100.0 }?.let { Percent(Math.round(it * 1000).toInt()) }
    }
}

fun Iterable<Percent>.total() = Percent(sumOf { it.thousandths })

/** Reads "8.5" and also "8,5", because many keyboards have only a comma. */
fun parseNumber(text: String): Double? = text.trim().replace(',', '.').toDoubleOrNull()?.takeIf { it.isFinite() }

/** At most one decimal, and no ".0". */
fun plainNumber(value: Double): String =
    BigDecimal.valueOf(value).setScale(1, RoundingMode.HALF_UP).stripTrailingZeros().toPlainString()
