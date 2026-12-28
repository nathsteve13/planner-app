package app.planner

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.planner.core.Plan
import app.planner.core.Project
import app.planner.core.Task
import app.planner.core.planningDay
import app.planner.data.Backup
import app.planner.data.Finished
import app.planner.data.PlannerStore
import java.io.InputStream
import java.time.LocalDate
import java.time.LocalDateTime
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/**
 * What the screens show and what the user can do. Every action is saved here and not in a screen,
 * so it also finishes when the user leaves the screen at once.
 */
class PlannerModel(private val store: PlannerStore, private val now: () -> LocalDateTime = LocalDateTime::now) : ViewModel() {
    private val currentDay = MutableStateFlow(planningDay(now()))
    val day: StateFlow<LocalDate> = currentDay

    /** Null until the database is open, so the app never shows "empty" by mistake. */
    val plan: StateFlow<Plan?> = store.plan.stateIn(viewModelScope, SharingStarted.Eagerly, null)
    val lastBackup: StateFlow<LocalDate?> = store.lastBackup.stateIn(viewModelScope, SharingStarted.Eagerly, null)

    /** A checked backup that waits for the user's yes. */
    val backupToRestore = MutableStateFlow<Backup?>(null)

    init {
        act { store.eraseOldTexts(day.value) }
    }

    /** The app can stay open overnight, so the screens ask for the time again when the user comes back. */
    fun lookAtClock() {
        currentDay.value = planningDay(now())
    }

    fun save(project: Project, then: (Long) -> Unit = {}) = act { then(store.save(project)) }

    fun save(task: Task, then: () -> Unit = {}) = act {
        store.save(task)
        then()
    }

    fun finish(taskId: Long, result: Double? = null, again: Boolean = false, then: (Finished) -> Unit) = act {
        store.finish(taskId, day.value, result, again)?.let(then)
    }

    fun undo(done: Task) = act { store.undo(done) }

    fun confirm(project: Project, then: () -> Unit) = act {
        if (project.confirmedOn == null) store.save(project.copy(confirmedOn = day.value))
        then()
    }

    fun delete(project: Project) = act { store.save(project.copy(deletedOn = day.value)) }

    fun bringBack(project: Project) = act { store.save(project.copy(deletedOn = null)) }

    fun delete(task: Task) = act { store.save(task.copy(deletedOn = day.value)) }

    fun bringBack(task: Task) = act { store.save(task.copy(deletedOn = null)) }

    /** [write] puts the bytes in the file that the user chose. */
    fun export(write: (ByteArray) -> Unit, then: (worked: Boolean) -> Unit) = act {
        val bytes = store.export(day.value)
        val worked = withContext(Dispatchers.IO) { runCatching { write(bytes) }.isSuccess }
        if (worked) store.setLastBackup(day.value)
        then(worked)
    }

    fun readBackup(open: () -> InputStream?, then: (Result<Backup>) -> Unit) = act {
        val read = withContext(Dispatchers.IO) { runCatching { requireNotNull(open()).use(Backup::read) } }
        backupToRestore.value = read.getOrNull()
        then(read)
    }

    fun restore(backup: Backup, then: () -> Unit) = act {
        store.restore(backup)
        backupToRestore.value = null
        then()
    }

    private fun act(block: suspend CoroutineScope.() -> Unit) {
        viewModelScope.launch(block = block)
    }
}
