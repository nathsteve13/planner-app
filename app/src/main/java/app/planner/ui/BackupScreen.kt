package app.planner.ui

import android.content.Context
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts.CreateDocument
import androidx.activity.result.contract.ActivityResultContracts.OpenDocument
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.planner.R
import app.planner.core.Percent
import app.planner.core.plainNumber
import app.planner.data.NewerBackup

private const val DATA_LIMIT_MB = 5

@Composable
fun BackupScreen(desk: Desk) {
    val context = LocalContext.current
    val last by desk.model.lastBackup.collectAsStateWithLifecycle()
    val export = rememberExport(desk)
    val pick = rememberLauncherForActivityResult(OpenDocument()) { uri ->
        if (uri != null) {
            desk.model.readBackup({ context.contentResolver.openInputStream(uri) }) { read ->
                read.onSuccess { desk.open(Sheet.Restore) }
                    .onFailure { desk.say(if (it is NewerBackup) R.string.newer_backup else R.string.bad_backup) }
            }
        }
    }
    val used = dataBytes(context) / 1_000_000.0
    Page(stringResource(R.string.backup), desk.navigator::back) {
        Text(stringResource(R.string.megabytes, plainNumber(maxOf(0.1, used))), Modifier.padding(top = 10.dp), style = MaterialTheme.typography.displaySmall)
        Dim(stringResource(R.string.data_used))
        ProgressBar(Percent((used / DATA_LIMIT_MB * 100_000).toInt().coerceIn(1_000, 100_000)), Modifier.padding(vertical = 12.dp))
        ValueRow(stringResource(R.string.last_export), last?.let { nearDate(it, desk.day) } ?: stringResource(R.string.never), line = false)
        ValueRow(stringResource(R.string.internet), stringResource(R.string.never_used))
        BigButton(stringResource(R.string.export_now), Modifier.padding(top = 14.dp), onClick = export)
        BigButton(stringResource(R.string.restore_file), Modifier.padding(top = 10.dp), ButtonKind.Second) { pick.launch(arrayOf("*/*")) }
        Dim(stringResource(R.string.backup_help), Modifier.padding(top = 14.dp), small = true)
    }
}

/** Asks where to save the file, and then writes it there. */
@Composable
fun rememberExport(desk: Desk): () -> Unit {
    val context = LocalContext.current
    val create = rememberLauncherForActivityResult(CreateDocument("application/octet-stream")) { uri ->
        if (uri != null) {
            desk.model.export({ bytes -> checkNotNull(context.contentResolver.openOutputStream(uri, "wt")).use { it.write(bytes) } }) { worked ->
                desk.say(if (worked) R.string.exported else R.string.export_failed)
            }
        }
    }
    return { create.launch("planner-${desk.day}.planner-backup") }
}

private fun dataBytes(context: Context): Long =
    context.getDatabasePath("planner.db").parentFile?.listFiles().orEmpty().filter { it.name.startsWith("planner.db") }.sumOf { it.length() }
