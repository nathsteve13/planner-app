package app.planner.ui

import androidx.annotation.StringRes
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.requiredSize
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathMeasure
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import app.planner.R
import app.planner.core.Percent
import app.planner.core.Problem
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset

val Edge = 18.dp

@Composable
fun Title(text: String, modifier: Modifier = Modifier) =
    Text(text, modifier.semantics { heading() }, style = MaterialTheme.typography.titleLarge)

@Composable
fun Dim(text: String, modifier: Modifier = Modifier, small: Boolean = false, align: TextAlign? = null) = Text(
    text,
    modifier,
    color = PlannerTheme.colors.dim,
    textAlign = align,
    style = if (small) MaterialTheme.typography.bodySmall else MaterialTheme.typography.bodyLarge,
)

enum class ButtonKind { Main, Second, Text }

@Composable
fun BigButton(text: String, modifier: Modifier = Modifier, kind: ButtonKind = ButtonKind.Main, onClick: () -> Unit) {
    val (back, front) = when (kind) {
        ButtonKind.Main -> MaterialTheme.colorScheme.primary to MaterialTheme.colorScheme.onPrimary
        ButtonKind.Second -> PlannerTheme.colors.tint to PlannerTheme.colors.onTint
        ButtonKind.Text -> Color.Transparent to MaterialTheme.colorScheme.primary
    }
    Box(
        modifier
            .fillMaxWidth()
            .press(onClick = onClick)
            .clip(RoundedCornerShape(16.dp))
            .background(back)
            .heightIn(min = if (kind == ButtonKind.Text) 46.dp else 52.dp)
            .padding(horizontal = 16.dp, vertical = 8.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(text, color = front, textAlign = TextAlign.Center, style = MaterialTheme.typography.labelLarge)
    }
}

@Composable
fun IconButton44(icon: ImageVector, label: String, modifier: Modifier = Modifier, onSky: Boolean = false, onClick: () -> Unit) {
    Box(
        modifier
            .press(onClick = onClick)
            .clip(RoundedCornerShape(14.dp))
            .background(if (onSky) PlannerTheme.colors.pill else Color.Transparent)
            .size(44.dp),
        contentAlignment = Alignment.Center,
    ) {
        Icon(icon, label, tint = if (onSky) PlannerTheme.colors.onPill else MaterialTheme.colorScheme.onBackground)
    }
}

/**
 * A progress bar that fills from [from] to [value]. [before] stays visible as a darker part, so the user
 * sees what the last task added.
 */
@Composable
fun ProgressBar(
    value: Percent,
    modifier: Modifier = Modifier,
    colour: Color = MaterialTheme.colorScheme.primary,
    before: Percent? = null,
    waitMillis: Int = 0,
) {
    val fill = remember { Animatable(before?.part ?: 0f) }
    LaunchedEffect(value) { fill.animateTo(value.part, tween(750, waitMillis, SmoothOut)) }
    val track = PlannerTheme.colors.track
    val label = stringResource(R.string.percent, value.toString())
    Box(
        modifier
            .fillMaxWidth()
            .height(12.dp)
            .clip(RoundedCornerShape(5.dp))
            .semantics { contentDescription = label }
            .drawBehind {
                drawRect(track)
                fun part(to: Float, alpha: Float) = drawRoundRect(
                    colour,
                    size = size.copy(width = size.width * to),
                    cornerRadius = CornerRadius(5.dp.toPx()),
                    alpha = alpha,
                )
                part(fill.value, if (before == null) 1f else 0.72f)
                if (before != null) part(minOf(before.part, fill.value), 1f)
            },
    )
}

private val Percent.part get() = (thousandths / 100_000f).coerceIn(0f, 1f)

/** Two or three choices in one line. The marker slides to the chosen one. */
@Composable
fun Choice(options: List<String>, selected: Int, modifier: Modifier = Modifier, onSelect: (Int) -> Unit) {
    val marker by animateFloatAsState(selected.toFloat(), spring(dampingRatio = 0.75f, stiffness = 500f), label = "choice")
    Box(modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(PlannerTheme.colors.soft).padding(4.dp).height(IntrinsicSize.Min)) {
        val primary = MaterialTheme.colorScheme.primary
        Spacer(
            Modifier.fillMaxSize().drawBehind {
                val width = size.width / options.size
                drawRoundRect(
                    primary,
                    topLeft = Offset(width * marker, 0f),
                    size = size.copy(width = width),
                    cornerRadius = CornerRadius(12.dp.toPx()),
                )
            },
        )
        Row(Modifier.fillMaxWidth().selectableGroup()) {
            options.forEachIndexed { index, option ->
                val colour by animateColorAsState(
                    if (index == selected) MaterialTheme.colorScheme.onPrimary else PlannerTheme.colors.dim, label = "choice text",
                )
                Box(
                    Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(12.dp))
                        .selectable(index == selected, role = Role.RadioButton) { onSelect(index) }
                        .heightIn(min = 44.dp)
                        .padding(horizontal = 6.dp, vertical = 4.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(option, color = colour, textAlign = TextAlign.Center, style = MaterialTheme.typography.labelMedium)
                }
            }
        }
    }
}

@Composable
fun Label(text: String) =
    Text(text, Modifier.padding(top = 18.dp, bottom = 7.dp), style = MaterialTheme.typography.bodyMedium)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun Field(
    label: String,
    value: String,
    modifier: Modifier = Modifier,
    hint: String = "",
    number: Boolean = false,
    last: Boolean = false,
    onChange: (String) -> Unit,
) {
    Column(modifier) {
        Label(label)
        OutlinedTextField(
            value = value,
            onValueChange = { if (it.length <= MAX_TEXT) onChange(it) },
            modifier = Modifier.fillMaxWidth().semantics { contentDescription = label },
            placeholder = { Dim(hint) },
            singleLine = true,
            textStyle = MaterialTheme.typography.bodyLarge,
            shape = RoundedCornerShape(14.dp),
            colors = OutlinedTextFieldDefaults.colors(unfocusedBorderColor = PlannerTheme.colors.fieldBorder),
            keyboardOptions = KeyboardOptions(
                capitalization = KeyboardCapitalization.Sentences,
                keyboardType = if (number) KeyboardType.Decimal else KeyboardType.Text,
                imeAction = if (last) ImeAction.Done else ImeAction.Next,
            ),
        )
    }
}

private const val MAX_TEXT = 200

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DateField(label: String, day: LocalDate, modifier: Modifier = Modifier, onChange: (LocalDate) -> Unit) {
    var open by rememberSaveable { mutableStateOf(false) }
    Column(modifier) {
        Label(label)
        Box(
            Modifier
                .fillMaxWidth()
                .press(smallest = 0.98f) { open = true }
                .border(1.dp, PlannerTheme.colors.fieldBorder, RoundedCornerShape(14.dp))
                .heightIn(min = 56.dp)
                .padding(horizontal = 14.dp),
            contentAlignment = Alignment.CenterStart,
        ) {
            Text(fullDate(day), style = MaterialTheme.typography.bodyLarge)
        }
    }
    if (open) {
        val picker = rememberDatePickerState(day.atStartOfDay(ZoneOffset.UTC).toInstant().toEpochMilli())
        DatePickerDialog(
            onDismissRequest = { open = false },
            confirmButton = {
                TextButton({
                    picker.selectedDateMillis?.let { onChange(Instant.ofEpochMilli(it).atZone(ZoneOffset.UTC).toLocalDate()) }
                    open = false
                }) { Text(stringResource(R.string.choose)) }
            },
            dismissButton = { TextButton({ open = false }) { Text(stringResource(R.string.cancel)) } },
        ) { DatePicker(picker) }
    }
}

/** What is wrong in a form. It shakes once for each try. */
@Composable
fun ColumnScope.Mistake(problem: Problem?, tries: Int) {
    AnimatedVisibility(problem != null) {
        Text(
            problem?.let { stringResource(it.text) }.orEmpty(),
            Modifier.padding(top = 9.dp).shake(tries).semantics { liveRegion = LiveRegionMode.Polite },
            color = MaterialTheme.colorScheme.error,
            style = MaterialTheme.typography.bodyMedium,
        )
    }
}

private val Problem.text: Int
    @StringRes get() = when (this) {
        Problem.NoName -> R.string.problem_no_name
        Problem.EndBeforeStart -> R.string.problem_end_before_start
        Problem.NoFinishedWhen -> R.string.problem_no_finished_when
        Problem.NoTitle -> R.string.problem_no_title
        Problem.NoProject -> R.string.problem_no_project
        Problem.BadContribution -> R.string.problem_bad_contribution
        Problem.NoDays -> R.string.problem_no_days
        Problem.PastDate -> R.string.problem_past_date
        Problem.TooManyPriorities -> R.string.problem_too_many_priorities
        Problem.BadStandard -> R.string.problem_bad_standard
        Problem.BadReached -> R.string.problem_bad_reached
        Problem.BadResult -> R.string.problem_bad_result
    }

/** A line in a list that opens something. */
@Composable
fun ListRow(
    title: String,
    subtitle: String,
    modifier: Modifier = Modifier,
    end: String = "",
    icon: @Composable () -> Unit = {},
    onClick: () -> Unit,
) {
    Column(modifier.press(smallest = 0.985f, corner = 4.dp, onClick = onClick)) {
        HorizontalDivider(color = PlannerTheme.colors.line)
        Row(
            Modifier.fillMaxWidth().heightIn(min = 56.dp).padding(vertical = 9.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            icon()
            Column(Modifier.weight(1f)) {
                Text(title, style = MaterialTheme.typography.bodyMedium)
                if (subtitle.isNotEmpty()) Dim(subtitle, small = true)
            }
            if (end.isNotEmpty()) Dim(end, small = true)
            Icon(PlannerIcons.Go, null, Modifier.size(20.dp), tint = PlannerTheme.colors.dim)
        }
    }
}

/** A name on the left and its value on the right. */
@Composable
fun ValueRow(name: String, value: String, line: Boolean = true) {
    if (line) HorizontalDivider(color = PlannerTheme.colors.line)
    Row(Modifier.fillMaxWidth().padding(vertical = 9.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Text(name, Modifier.weight(1f), style = MaterialTheme.typography.bodyLarge)
        Text(value, textAlign = TextAlign.End, style = MaterialTheme.typography.bodyMedium)
    }
}

@Composable
fun Card(modifier: Modifier = Modifier, warm: Boolean = false, content: @Composable ColumnScope.() -> Unit) {
    Column(
        modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(if (warm) 20.dp else 16.dp))
            .background(if (warm) PlannerTheme.colors.warn else PlannerTheme.colors.soft)
            .padding(horizontal = 15.dp, vertical = 14.dp),
        content = content,
    )
}

@Composable
fun ColourDot(colour: Color, modifier: Modifier = Modifier) =
    Spacer(modifier.size(14.dp).clip(RoundedCornerShape(4.dp)).background(colour))

/** The square that the user checks. The check mark draws itself, the box jumps, and small blocks fly away. */
@Composable
fun CheckBox(done: Boolean, colour: Color) {
    val line by animateFloatAsState(if (done) 1f else 0f, tween(if (done) 260 else 120, if (done) 90 else 0), label = "check")
    val fill by animateColorAsState(if (done) colour else Color.Transparent, tween(160), label = "box")
    val jump = remember { Animatable(1f) }
    var was by remember { mutableStateOf(done) }
    LaunchedEffect(done) {
        if (done && !was) {
            jump.snapTo(0.6f)
            jump.animateTo(1f, spring(dampingRatio = 0.35f, stiffness = 600f))
        }
        was = done
    }
    val path = remember { PathParser().parsePathString(CHECK_PATH).toPath() }
    val measure = remember { PathMeasure().apply { setPath(path, false) } }
    Box(Modifier.size(28.dp), contentAlignment = Alignment.Center) {
        Sparks(done, colour, Modifier.requiredSize(120.dp))
        Spacer(
            Modifier
                .size(28.dp)
                .graphicsLayer {
                    scaleX = jump.value
                    scaleY = jump.value
                }
                .background(fill, RoundedCornerShape(9.dp))
                .border(2.5.dp, colour, RoundedCornerShape(9.dp))
                .drawBehind {
                    if (line == 0f) return@drawBehind
                    val part = Path()
                    measure.getSegment(0f, measure.length * line, part)
                    scale(size.width / 24f * 0.8f, center) {
                        translateToMiddle(part)
                    }
                },
        )
    }
}

private fun DrawScope.translateToMiddle(path: Path) {
    val moved = Path().apply {
        addPath(path, center - Offset(12f, 12f))
    }
    drawPath(moved, Color.White, style = Stroke(3.4f, cap = StrokeCap.Round, join = StrokeJoin.Round))
}
