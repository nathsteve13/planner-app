package app.planner.reminders

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Runs at the time of a reminder, and after a restart, an update or a change of the clock. */
class ReminderReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) = Reminders.showDue(context)
}
