package app.planner.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import app.planner.R

/** Colours that Material has no name for. The values come from design/source/style.css. */
@Immutable
data class PlannerColors(
    val dim: Color,
    val line: Color,
    val soft: Color,
    val tint: Color,
    val onTint: Color,
    val good: Color,
    val warn: Color,
    val track: Color,
    val fieldBorder: Color,
    val sky: Brush,
    val onSky: Color,
    val pill: Color,
    val onPill: Color,
)

private val LightExtra = PlannerColors(
    dim = Color(0xFF55607D),
    line = Color(0xFFD9DFEC),
    soft = Color(0xFFF0F3FA),
    tint = Color(0xFFE4E9FF),
    onTint = Color(0xFF1D37A6),
    good = Color(0xFF1D7A50),
    warn = Color(0xFFFFF0C9),
    track = Color(0xFFDFE5F1),
    fieldBorder = Color(0xFF8791AB),
    sky = Brush.verticalGradient(listOf(Color(0xFF62B8EA), Color(0xFFD3EDF8))),
    onSky = Color(0xFF10203F),
    pill = Color.White.copy(alpha = 0.82f),
    onPill = Color(0xFF16213D),
)
private val DarkExtra = PlannerColors(
    dim = Color(0xFFA9B3D2),
    line = Color(0xFF2D3759),
    soft = Color(0xFF1D2644),
    tint = Color(0xFF27336A),
    onTint = Color(0xFFDFE5FF),
    good = Color(0xFF6FD3A3),
    warn = Color(0xFF46391A),
    track = Color(0xFF303B61),
    fieldBorder = Color(0xFF6D79A4),
    sky = Brush.verticalGradient(listOf(Color(0xFF0F1A44), Color(0xFF2C4384))),
    onSky = Color.White,
    pill = Color(0xFF0A0F28).copy(alpha = 0.6f),
    onPill = Color.White,
)

/** The colours of the buildings, in the order of the project form. The number is saved with the project. */
val ProjectColours = listOf(
    0xFF2F9E6E, 0xFFE5533A, 0xFF3D63DD, 0xFFE0A00C, 0xFF9A55C4, 0xFF0F94A6, 0xFFD9487F, 0xFF6F7D99,
).map(::Color)

fun projectColour(number: Int): Color = ProjectColours[number.mod(ProjectColours.size)]

/** The colour of a new level, in light and in dark. */
val Gold = Color(0xFFFFB52B)
val OnGold = Color(0xFF2A1B00)

private val LightScheme = lightColorScheme(
    primary = Color(0xFF2546CF),
    onPrimary = Color.White,
    background = Color.White,
    onBackground = Color(0xFF16213D),
    surface = Color.White,
    onSurface = Color(0xFF16213D),
    inverseSurface = Color(0xFF16213D),
    inverseOnSurface = Color.White,
    error = Color(0xFFB3261E),
    surfaceContainerLow = Color.White,
    surfaceContainerHigh = Color.White,
    onSurfaceVariant = Color(0xFF55607D),
)
private val DarkScheme = darkColorScheme(
    primary = Color(0xFF9DB1FF),
    onPrimary = Color(0xFF10183A),
    background = Color(0xFF141B33),
    onBackground = Color(0xFFEEF1FB),
    surface = Color(0xFF141B33),
    onSurface = Color(0xFFEEF1FB),
    inverseSurface = Color(0xFFEEF1FB),
    inverseOnSurface = Color(0xFF141B33),
    error = Color(0xFFFFB4AB),
    surfaceContainerLow = Color(0xFF141B33),
    surfaceContainerHigh = Color(0xFF1D2644),
    onSurfaceVariant = Color(0xFFA9B3D2),
)

private val Unbounded = FontFamily(Font(R.font.unbounded_semibold, FontWeight.SemiBold))
private val Figtree = FontFamily(
    listOf(FontWeight.Normal, FontWeight.SemiBold, FontWeight.Bold).map { weight ->
        Font(R.font.figtree, weight, variationSettings = FontVariation.Settings(FontVariation.weight(weight.weight)))
    },
)

private val PlannerTypography = Typography(
    displaySmall = TextStyle(fontFamily = Unbounded, fontWeight = FontWeight.SemiBold, fontSize = 36.sp, lineHeight = 42.sp, letterSpacing = (-0.02).em),
    headlineMedium = TextStyle(fontFamily = Unbounded, fontWeight = FontWeight.SemiBold, fontSize = 24.sp, lineHeight = 28.sp, letterSpacing = (-0.02).em),
    headlineSmall = TextStyle(fontFamily = Unbounded, fontWeight = FontWeight.SemiBold, fontSize = 20.sp, lineHeight = 25.sp, letterSpacing = (-0.02).em),
    titleLarge = TextStyle(fontFamily = Unbounded, fontWeight = FontWeight.SemiBold, fontSize = 17.sp, lineHeight = 22.sp, letterSpacing = (-0.01).em),
    bodyLarge = TextStyle(fontFamily = Figtree, fontSize = 16.sp, lineHeight = 23.sp),
    bodyMedium = TextStyle(fontFamily = Figtree, fontWeight = FontWeight.SemiBold, fontSize = 16.sp, lineHeight = 23.sp),
    titleMedium = TextStyle(fontFamily = Unbounded, fontWeight = FontWeight.SemiBold, fontSize = 15.sp, lineHeight = 21.sp, letterSpacing = (-0.02).em),
    bodySmall = TextStyle(fontFamily = Figtree, fontSize = 14.sp, lineHeight = 20.sp),
    labelLarge = TextStyle(fontFamily = Figtree, fontWeight = FontWeight.Bold, fontSize = 16.sp, lineHeight = 21.sp),
    labelMedium = TextStyle(fontFamily = Figtree, fontWeight = FontWeight.SemiBold, fontSize = 13.sp, lineHeight = 17.sp),
)

private val LocalPlannerColors = staticCompositionLocalOf { LightExtra }

object PlannerTheme {
    val colors: PlannerColors
        @Composable get() = LocalPlannerColors.current
}

@Composable
fun PlannerTheme(dark: Boolean = isSystemInDarkTheme(), content: @Composable () -> Unit) {
    CompositionLocalProvider(LocalPlannerColors provides if (dark) DarkExtra else LightExtra) {
        MaterialTheme(
            colorScheme = if (dark) DarkScheme else LightScheme,
            typography = PlannerTypography,
            content = content,
        )
    }
}
