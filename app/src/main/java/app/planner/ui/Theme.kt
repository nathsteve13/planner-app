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
data class PlannerColors(val dim: Color, val line: Color, val tint: Color, val sky: Brush, val onSky: Color)

private val LightExtra = PlannerColors(
    dim = Color(0xFF55607D),
    line = Color(0xFFD9DFEC),
    tint = Color(0xFFE4E9FF),
    sky = Brush.verticalGradient(listOf(Color(0xFF62B8EA), Color(0xFFD3EDF8))),
    onSky = Color(0xFF10203F),
)
private val DarkExtra = PlannerColors(
    dim = Color(0xFFA9B3D2),
    line = Color(0xFF2D3759),
    tint = Color(0xFF27336A),
    sky = Brush.verticalGradient(listOf(Color(0xFF0F1A44), Color(0xFF2C4384))),
    onSky = Color.White,
)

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
)

private val Unbounded = FontFamily(Font(R.font.unbounded_semibold, FontWeight.SemiBold))
private val Figtree = FontFamily(
    listOf(FontWeight.Normal, FontWeight.SemiBold, FontWeight.Bold).map { weight ->
        Font(R.font.figtree, weight, variationSettings = FontVariation.Settings(FontVariation.weight(weight.weight)))
    },
)

private val PlannerTypography = Typography(
    headlineMedium = TextStyle(fontFamily = Unbounded, fontWeight = FontWeight.SemiBold, fontSize = 24.sp, lineHeight = 28.sp, letterSpacing = (-0.02).em),
    titleLarge = TextStyle(fontFamily = Unbounded, fontWeight = FontWeight.SemiBold, fontSize = 17.sp, lineHeight = 22.sp, letterSpacing = (-0.01).em),
    bodyLarge = TextStyle(fontFamily = Figtree, fontSize = 16.sp, lineHeight = 23.sp),
    bodyMedium = TextStyle(fontFamily = Figtree, fontWeight = FontWeight.SemiBold, fontSize = 16.sp, lineHeight = 23.sp),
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
