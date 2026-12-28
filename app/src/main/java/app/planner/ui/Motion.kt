package app.planner.ui

import android.animation.ValueAnimator
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.LocalIndication
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.dp
import app.planner.core.plainNumber
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin
import kotlin.random.Random
import kotlinx.coroutines.delay
import androidx.compose.ui.unit.Dp

// The times and curves come from design/source/motion.js, and docs/animations.md has the rules.
// Compose follows Android's "Remove animations" setting: every animation then jumps to its end.

val SmoothOut = CubicBezierEasing(0.2f, 0.8f, 0.2f, 1f)
val QuickAway = CubicBezierEasing(0.4f, 0f, 1f, 1f)

/** A pause that belongs to an animation, so there is none when animations are off. */
suspend fun motionPause(millis: Long) {
    if (ValueAnimator.areAnimatorsEnabled()) delay(millis)
}

/** A button that gets a little smaller under the finger. */
fun Modifier.press(
    label: String? = null,
    enabled: Boolean = true,
    role: Role = Role.Button,
    smallest: Float = 0.94f,
    corner: Dp = 16.dp,
    onClick: () -> Unit,
): Modifier = composed {
    val touch = remember { MutableInteractionSource() }
    val pressed by touch.collectIsPressedAsState()
    val scale by animateFloatAsState(if (pressed) smallest else 1f, spring(dampingRatio = 0.5f, stiffness = 900f), label = "press")
    this
        .graphicsLayer {
            scaleX = scale
            scaleY = scale
            clip = corner > 0.dp
            shape = RoundedCornerShape(corner)
        }
        .clickable(touch, LocalIndication.current.takeIf { corner > 0.dp }, enabled, label, role, onClick)
}

/** Counts from [from] to [to], such as "25%" to "50%". Screen readers hear only the end. */
@Composable
fun CountingText(
    from: Double,
    to: Double,
    style: TextStyle,
    modifier: Modifier = Modifier,
    waitMillis: Int = 0,
    text: (String) -> String,
) {
    val end = text(plainNumber(to))
    val value = remember { Animatable(from.toFloat()) }
    LaunchedEffect(to) { value.animateTo(to.toFloat(), tween(750, waitMillis, SmoothOut)) }
    val now = if (value.value == to.toFloat()) end else text(plainNumber(value.value.toDouble()))
    Text(now, modifier.clearAndSetSemantics { contentDescription = end }, style = style)
}

/** Shakes once each time [count] grows, for a mistake in a form. */
@Composable
fun Modifier.shake(count: Int): Modifier {
    val move = remember { Animatable(0f) }
    LaunchedEffect(count) {
        if (count == 0) return@LaunchedEffect
        for (x in listOf(-7f, 7f, -5f, 5f, 0f)) move.animateTo(x, tween(60, easing = LinearEasing))
    }
    return graphicsLayer { translationX = move.value * density }
}

/** Small blocks that fly away from the middle, once, when [on] changes from false to true. */
@Composable
fun Sparks(on: Boolean, colour: Color, modifier: Modifier = Modifier) {
    val time = remember { Animatable(1f) }
    var was by remember { mutableStateOf(on) }
    LaunchedEffect(on) {
        if (on && !was) {
            time.snapTo(0f)
            time.animateTo(1f, tween(650, easing = SmoothOut))
        }
        was = on
    }
    Canvas(modifier) {
        val t = time.value
        if (t >= 1f) return@Canvas
        repeat(SPARKS) { i ->
            val angle = 2 * PI * i / SPARKS + 0.3
            val far = (34 + 9 * (i % 3)).dp.toPx() * t
            val side = (6 + i % 3 * 2).dp.toPx() * (1 - 0.6f * t)
            val at = center + Offset((cos(angle) * far).toFloat(), (sin(angle) * far + far * 0.3).toFloat())
            rotate(t * 200, at) {
                drawRoundRect(colour, at - Offset(side / 2, side / 2), Size(side, side), CornerRadius(side / 4), alpha = 1 - t)
            }
        }
    }
}

private const val SPARKS = 9

private class Paper(random: Random) {
    val x = random.nextFloat()
    val drift = random.nextFloat() - 0.5f
    val fall = 0.55f + random.nextFloat() * 0.45f
    val turn = (random.nextFloat() - 0.5f) * 900
    val start = random.nextFloat() * 0.2f
    val size = 7 + random.nextFloat() * 7
}

/** Confetti for a new level and a finished project. It lies over the content and never takes a tap. */
@Composable
fun Confetti(modifier: Modifier = Modifier, waitMillis: Long = 0) {
    val time = remember { Animatable(0f) }
    val papers = remember { Random(7).let { random -> List(34) { Paper(random) } } }
    LaunchedEffect(Unit) {
        motionPause(waitMillis)
        time.animateTo(1f, tween(2200, easing = LinearEasing))
    }
    Canvas(modifier) {
        if (time.value == 0f || time.value == 1f) return@Canvas
        papers.forEachIndexed { i, paper ->
            val t = ((time.value - paper.start) / (1 - paper.start)).coerceIn(0f, 1f)
            val side = paper.size.dp.toPx()
            val at = Offset(size.width * (paper.x + paper.drift * 0.35f * t), size.height * paper.fall * t - side)
            val fade = ((1 - t) * 4).coerceAtMost(1f)
            if (t > 0) {
                rotate(paper.turn * t, at) {
                    drawRoundRect(projectColour(i), at - Offset(side / 2, side / 2), Size(side, side), CornerRadius(side / 5), alpha = fade)
                }
            }
        }
    }
}
