package app.planner.data

import androidx.room.ColumnInfo
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Index
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.RoomDatabase
import androidx.room.Upsert
import app.planner.core.Percent
import app.planner.core.Project
import app.planner.core.Task
import java.time.DayOfWeek
import java.time.LocalDate
import kotlinx.coroutines.flow.Flow

// Small number formats: a date is a day number, and a percentage is in thousandths.
// `details` is for the JSON of one project type, so a new type never changes the database.

@Entity(tableName = "projects")
data class ProjectRow(
    @PrimaryKey(autoGenerate = true) val id: Long,
    val type: String,
    val name: String,
    val colour: Int,
    val start: Long,
    @ColumnInfo(name = "end_day") val end: Long,
    @ColumnInfo(name = "finished_when") val finishedWhen: String,
    @ColumnInfo(name = "confirmed_on") val confirmedOn: Long?,
    @ColumnInfo(name = "deleted_on") val deletedOn: Long?,
    val details: String?,
)

@Entity(tableName = "tasks", indices = [Index("project_id"), Index("habit_id")])
data class TaskRow(
    @PrimaryKey(autoGenerate = true) val id: Long,
    @ColumnInfo(name = "project_id") val projectId: Long,
    val title: String,
    val contribution: Int?,
    val date: Long?,
    /** One bit for each weekday. Monday is 1. */
    val repeat: Int,
    @ColumnInfo(name = "planned_times") val plannedTimes: Int,
    val priority: Boolean,
    @ColumnInfo(name = "habit_id") val habitId: Long?,
    @ColumnInfo(name = "result_name") val resultName: String?,
    val standard: Double?,
    val reached: Int?,
    val result: Double?,
    @ColumnInfo(name = "done_on") val doneOn: Long?,
    @ColumnInfo(name = "share_when_done") val shareWhenDone: Int?,
    val earned: Int?,
    @ColumnInfo(name = "deleted_on") val deletedOn: Long?,
    val details: String?,
)

@Entity(tableName = "settings")
data class SettingRow(@PrimaryKey val name: String, val value: String)

@Dao
interface PlannerDao {
    @Query("SELECT * FROM projects ORDER BY id")
    fun projects(): Flow<List<ProjectRow>>

    @Query("SELECT * FROM tasks ORDER BY id")
    fun tasks(): Flow<List<TaskRow>>

    @Query("SELECT * FROM projects ORDER BY id")
    suspend fun allProjects(): List<ProjectRow>

    @Query("SELECT * FROM tasks ORDER BY id")
    suspend fun allTasks(): List<TaskRow>

    @Query("SELECT details FROM projects WHERE id = :id")
    suspend fun projectDetails(id: Long): String?

    @Query("SELECT details FROM tasks WHERE id = :id")
    suspend fun taskDetails(id: Long): String?

    @Query("SELECT value FROM settings WHERE name = :name")
    fun setting(name: String): Flow<String?>

    /** The new ID, or -1 when an old row was changed. */
    @Upsert
    suspend fun save(row: ProjectRow): Long

    @Upsert
    suspend fun save(row: TaskRow): Long

    @Upsert
    suspend fun saveProjects(rows: List<ProjectRow>)

    @Upsert
    suspend fun saveTasks(rows: List<TaskRow>)

    @Upsert
    suspend fun save(row: SettingRow)

    /** Only for undoing one day of a habit. Everything else is marked as deleted and keeps its XP. */
    @Query("DELETE FROM tasks WHERE id = :id AND habit_id IS NOT NULL")
    suspend fun removeHabitDay(id: Long)

    @Query("DELETE FROM projects")
    suspend fun clearProjects()

    @Query("DELETE FROM tasks")
    suspend fun clearTasks()
}

@Database(entities = [ProjectRow::class, TaskRow::class, SettingRow::class], version = 1)
abstract class PlannerDatabase : RoomDatabase() {
    abstract fun dao(): PlannerDao
}

fun ProjectRow.toProject() = Project(
    id, type, name, colour, day(start), day(end), finishedWhen, confirmedOn?.let(::day), deletedOn?.let(::day),
)

fun Project.toRow(details: String? = null) = ProjectRow(
    id, type, name, colour, start.toEpochDay(), end.toEpochDay(), finishedWhen,
    confirmedOn?.toEpochDay(), deletedOn?.toEpochDay(), details,
)

fun TaskRow.toTask() = Task(
    id = id,
    projectId = projectId,
    title = title,
    contribution = contribution?.let(::Percent),
    date = date?.let(::day),
    repeat = DayOfWeek.entries.filter { repeat and (1 shl it.ordinal) != 0 }.toSet(),
    plannedTimes = plannedTimes,
    priority = priority,
    habitId = habitId,
    resultName = resultName,
    standard = standard,
    reached = reached?.let(::Percent),
    result = result,
    doneOn = doneOn?.let(::day),
    shareWhenDone = shareWhenDone?.let(::Percent),
    earned = earned?.let(::Percent),
    deletedOn = deletedOn?.let(::day),
)

fun Task.toRow(details: String? = null) = TaskRow(
    id = id,
    projectId = projectId,
    title = title,
    contribution = contribution?.thousandths,
    date = date?.toEpochDay(),
    repeat = repeat.sumOf { 1 shl it.ordinal },
    plannedTimes = plannedTimes,
    priority = priority,
    habitId = habitId,
    resultName = resultName,
    standard = standard,
    reached = reached?.thousandths,
    result = result,
    doneOn = doneOn?.toEpochDay(),
    shareWhenDone = shareWhenDone?.thousandths,
    earned = earned?.thousandths,
    deletedOn = deletedOn?.toEpochDay(),
    details = details,
)

private fun day(number: Long): LocalDate = LocalDate.ofEpochDay(number)
