package app.planner.ui

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.addPathNodes
import androidx.compose.ui.unit.dp

/** The check mark in a 24 by 24 square. The finish animation draws the same line. */
const val CHECK_PATH = "M5 12.5l4.5 4.5L19 7.5"

/** Line icons from design/source/figs.js, drawn as shapes so they add almost no size. */
object PlannerIcons {
    val Today = icon("today", square(4f, 13f) + square(13f, 13f) + square(8.5f, 4f))
    val Milestones = icon("milestones", "M4 20V10l6-3v13M10 20V4l10 4v12M3 20h18M14 11h2M14 15h2")
    val Evaluate = icon("evaluate", "M5 4h14v11l-5 5H5zM14 20v-5h5M9 9h6M9 13h3")
    val Gym = icon("gym", "M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12")
    val Plus = icon("plus", "M12 5v14M5 12h14", stroke = 2.6f)
    val Back = icon("back", "M15 5l-7 7 7 7")
    val Go = icon("go", "M9 5l7 7-7 7")
    val Menu = icon("menu", "M5 7h14M5 12h14M5 17h14")
    val Check = icon("check", CHECK_PATH, stroke = 3.4f)
    val Fire = icon("fire", "M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-3 2-4 .5 2 1.5 2.5 2.5 2.5C10 9 10.5 6 12 3z")

    /** A 7 by 7 block with round corners, like the blocks of the city. */
    private fun square(x: Float, y: Float) =
        "M${x + 1.5f} ${y}h4a1.5 1.5 0 0 1 1.5 1.5v4a1.5 1.5 0 0 1-1.5 1.5h-4a1.5 1.5 0 0 1-1.5-1.5v-4a1.5 1.5 0 0 1 1.5-1.5z"

    private fun icon(name: String, path: String, stroke: Float = 2f): ImageVector =
        ImageVector.Builder(name, defaultWidth = 24.dp, defaultHeight = 24.dp, viewportWidth = 24f, viewportHeight = 24f)
            .addPath(
                pathData = addPathNodes(path),
                stroke = SolidColor(Color.Black),
                strokeLineWidth = stroke,
                strokeLineCap = StrokeCap.Round,
                strokeLineJoin = StrokeJoin.Round,
            )
            .build()
}
