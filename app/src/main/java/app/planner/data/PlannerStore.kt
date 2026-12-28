package app.planner.data

import android.content.Context
import androidx.room.Room
import androidx.room.withTransaction
import app.planner.core.Percent
import app.planner.core.Plan
import app.planner.core.Project
import app.planner.core.Task
import java.time.LocalDate
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.flowOn
import kotlinx.coroutines.flow.map

/** What the app shows after a task is finished. [newLevel] is null when the level stayed the same. */
data class Finished(val rowId: Long, val progressBefore: Percent, val newLevel: Int?)

/** The only way to the database. Each function saves everything or nothing. */
class PlannerStore(private val database: PlannerDatabase) {
    private val dao = database.dao()

    val plan: Flow<Plan> = combine(dao.projects(), dao.tasks(), ::planOf).flowOn(Dispatchers.Default)

    val lastBackup: Flow<LocalDate?> =
        dao.setting(LAST_BACKUP).map { it?.toLongOrNull()?.let(LocalDate::ofEpochDay) }

    private fun planOf(projects: List<ProjectRow>, tasks: List<TaskRow>) =
        Plan(projects.map { it.toProject() }, tasks.map { it.toTask() })

    private suspend fun currentPlan() = planOf(dao.allProjects(), dao.allTasks())

    /** Saves a new or changed project and returns its ID. */
    suspend fun save(project: Project): Long = database.withTransaction {
        dao.save(project.toRow(dao.projectDetails(project.id))).takeIf { it > 0 } ?: project.id
    }

    suspend fun save(task: Task): Long = database.withTransaction {
        dao.save(task.toRow(dao.taskDetails(task.id))).takeIf { it > 0 } ?: task.id
    }

    /**
     * Finishes a task, or a habit for this [day]. A second quick tap changes nothing and returns null.
     * With [again], a finished task gets a new result.
     */
    suspend fun finish(taskId: Long, day: LocalDate, result: Double?, again: Boolean = false): Finished? = database.withTransaction {
        var plan = currentPlan()
        var task = plan.task(taskId) ?: return@withTransaction null
        var doneDay = day
        plan.doneRow(task, day)?.let { old ->
            if (!again) return@withTransaction null
            doneDay = old.doneOn ?: day
            undo(old)
            plan = currentPlan()
            task = plan.task(taskId) ?: return@withTransaction null
        }
        val rowId = save(plan.finish(task, doneDay, result))
        Finished(rowId, plan.progress(task.projectId), currentPlan().level.takeIf { it > plan.level })
    }

    /** Takes a finished task back. The day of a habit is removed, and a normal task is open again. */
    suspend fun undo(done: Task) {
        if (done.habitId != null) {
            dao.removeHabitDay(done.id)
        } else {
            save(done.copy(doneOn = null, result = null, shareWhenDone = null, earned = null))
        }
    }

    suspend fun eraseOldTexts(day: LocalDate) = database.withTransaction {
        val (projects, tasks) = currentPlan().toErase(day)
        // The details of a project type can hold texts too, so they go as well.
        dao.saveProjects(projects.map { it.toRow() })
        dao.saveTasks(tasks.map { it.toRow() })
    }

    suspend fun setLastBackup(day: LocalDate) = dao.save(SettingRow(LAST_BACKUP, day.toEpochDay().toString()))

    suspend fun export(day: LocalDate): ByteArray = database.withTransaction {
        Backup(day, dao.allProjects(), dao.allTasks()).toBytes()
    }

    /** Replaces everything. If anything goes wrong, the old data stays. */
    suspend fun restore(backup: Backup) = database.withTransaction {
        dao.clearTasks()
        dao.clearProjects()
        dao.saveProjects(backup.projects)
        dao.saveTasks(backup.tasks)
    }

    companion object {
        private const val LAST_BACKUP = "last_backup"

        fun open(context: Context) =
            PlannerStore(Room.databaseBuilder(context, PlannerDatabase::class.java, "planner.db").build())
    }
}
