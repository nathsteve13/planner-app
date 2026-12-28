package app.planner.data

import java.io.ByteArrayOutputStream
import java.io.IOException
import java.io.InputStream
import java.time.LocalDate
import java.util.zip.GZIPInputStream
import java.util.zip.GZIPOutputStream
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject

/** The file is not a backup of this app, or it is damaged. */
class BadBackup(cause: Throwable? = null) : IOException(cause)

/** The file was made by a newer version of the app. */
class NewerBackup : IOException()

/** All data of the app in one small compressed file. Every value is checked before anything is replaced. */
class Backup(val day: LocalDate, val projects: List<ProjectRow>, val tasks: List<TaskRow>) {

    fun toBytes(): ByteArray {
        val json = JSONObject()
            .put("app", APP)
            .put("format", FORMAT)
            .put("day", day.toString())
            .put("projects", JSONArray(projects.map(::write)))
            .put("tasks", JSONArray(tasks.map(::write)))
        val out = ByteArrayOutputStream()
        GZIPOutputStream(out).use { it.write(json.toString().toByteArray()) }
        return out.toByteArray()
    }

    companion object {
        private const val APP = "planner"
        private const val FORMAT = 1

        /** Ten years of heavy use is far below this. It stops a broken file from filling the memory. */
        private const val MAX_BYTES = 40_000_000

        fun read(input: InputStream): Backup = try {
            val bytes = GZIPInputStream(input).use { it.readNBytesUpTo(MAX_BYTES + 1) }
            if (bytes.size > MAX_BYTES) throw BadBackup()
            val json = JSONObject(String(bytes))
            if (json.getString("app") != APP) throw BadBackup()
            if (json.getInt("format") > FORMAT) throw NewerBackup()
            val projects = json.getJSONArray("projects").rows(::readProject)
            val tasks = json.getJSONArray("tasks").rows(::readTask)
            check(projects, tasks)
            Backup(LocalDate.parse(json.getString("day")), projects, tasks)
        } catch (e: NewerBackup) {
            throw e
        } catch (e: IOException) {
            throw BadBackup(e)
        } catch (e: JSONException) {
            throw BadBackup(e)
        } catch (e: java.time.DateTimeException) {
            throw BadBackup(e)
        }

        private fun check(projects: List<ProjectRow>, tasks: List<TaskRow>) {
            val projectIds = projects.map { it.id }.toSet()
            val taskIds = tasks.map { it.id }.toSet()
            val percent = 0..100_000
            val good = projectIds.size == projects.size && taskIds.size == tasks.size &&
                projects.all { it.id > 0 && it.end >= it.start } &&
                tasks.all { task ->
                    task.id > 0 && task.projectId in projectIds && task.repeat in 0..127 && task.plannedTimes >= 0 &&
                        (task.habitId == null || task.habitId in taskIds) &&
                        listOfNotNull(task.contribution, task.reached, task.shareWhenDone, task.earned).all { it in percent }
                }
            if (!good) throw BadBackup()
        }
    }
}

private fun write(row: ProjectRow) = JSONObject()
    .put("id", row.id).put("type", row.type).put("name", row.name).put("colour", row.colour)
    .put("start", row.start).put("end", row.end).put("finished_when", row.finishedWhen)
    .put("confirmed_on", row.confirmedOn).put("deleted_on", row.deletedOn).put("details", row.details)

private fun readProject(json: JSONObject) = ProjectRow(
    id = json.getLong("id"),
    type = json.getString("type"),
    name = json.getString("name"),
    colour = json.getInt("colour"),
    start = json.day("start"),
    end = json.day("end"),
    finishedWhen = json.getString("finished_when"),
    confirmedOn = json.orNull("confirmed_on") { day(it) },
    deletedOn = json.orNull("deleted_on") { day(it) },
    details = json.orNull("details") { getString(it) },
)

/** Empty values are left out, which keeps the file small. */
private fun write(row: TaskRow) = JSONObject()
    .put("id", row.id).put("project", row.projectId).put("title", row.title)
    .put("contribution", row.contribution).put("date", row.date)
    .put("repeat", row.repeat).put("planned_times", row.plannedTimes).put("priority", row.priority)
    .put("habit", row.habitId).put("result_name", row.resultName).put("standard", row.standard)
    .put("reached", row.reached).put("result", row.result).put("done_on", row.doneOn)
    .put("share_when_done", row.shareWhenDone).put("earned", row.earned)
    .put("deleted_on", row.deletedOn).put("details", row.details)

private fun readTask(json: JSONObject) = TaskRow(
    id = json.getLong("id"),
    projectId = json.getLong("project"),
    title = json.getString("title"),
    contribution = json.orNull("contribution") { getInt(it) },
    date = json.orNull("date") { day(it) },
    repeat = json.getInt("repeat"),
    plannedTimes = json.getInt("planned_times"),
    priority = json.getBoolean("priority"),
    habitId = json.orNull("habit") { getLong(it) },
    resultName = json.orNull("result_name") { getString(it) },
    standard = json.orNull("standard") { getDouble(it) },
    reached = json.orNull("reached") { getInt(it) },
    result = json.orNull("result") { getDouble(it) },
    doneOn = json.orNull("done_on") { day(it) },
    shareWhenDone = json.orNull("share_when_done") { getInt(it) },
    earned = json.orNull("earned") { getInt(it) },
    deletedOn = json.orNull("deleted_on") { day(it) },
    details = json.orNull("details") { getString(it) },
)

private fun <T> JSONArray.rows(read: (JSONObject) -> T): List<T> = List(length()) { read(getJSONObject(it)) }

private fun <T> JSONObject.orNull(name: String, read: JSONObject.(String) -> T): T? =
    if (isNull(name)) null else read(name)

/** A day number that is a real date. */
private fun JSONObject.day(name: String): Long = getLong(name).also(LocalDate::ofEpochDay)

private fun InputStream.readNBytesUpTo(limit: Int): ByteArray {
    val out = ByteArrayOutputStream()
    val buffer = ByteArray(16 * 1024)
    while (out.size() < limit) {
        val count = read(buffer, 0, minOf(buffer.size, limit - out.size()))
        if (count < 0) break
        out.write(buffer, 0, count)
    }
    return out.toByteArray()
}
