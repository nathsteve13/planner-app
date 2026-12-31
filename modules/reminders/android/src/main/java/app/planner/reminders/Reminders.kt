package app.planner.reminders

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject
import java.time.Duration
import java.time.LocalDateTime
import java.time.ZoneId

/**
 * Keeps the list of coming reminders on the phone and wakes up for the next one.
 * The app writes the whole list after every change, so nothing here knows the plan.
 * Times are on the clock of the phone, such as 2027-05-05T06:30, so they stay right in another time zone.
 */
internal object Reminders {
  private const val LIST = "list"
  /** Version 0.5 had a quieter channel, and Android never lets an app make a channel louder. */
  private const val OLD_CHANNEL = "reminders"
  private const val CHANNEL = "plan"
  /** A reminder that is older than this, because the phone was off, is not shown any more. */
  private val TOO_LATE = Duration.ofHours(3)

  private fun saved(context: Context) = context.getSharedPreferences("reminders", Context.MODE_PRIVATE)

  fun schedule(context: Context, list: String, channelName: String) {
    val manager = context.getSystemService(NotificationManager::class.java)
    manager.createNotificationChannel(NotificationChannel(CHANNEL, channelName, NotificationManager.IMPORTANCE_HIGH))
    manager.deleteNotificationChannel(OLD_CHANNEL)
    saved(context).edit().putString(LIST, list).apply()
    wakeForNext(context)
  }

  /** Shows every reminder whose time has come, and waits for the next one. */
  fun showDue(context: Context) {
    val now = LocalDateTime.now()
    val (due, coming) = read(context).partition { !timeOf(it).isAfter(now) }
    if (due.isNotEmpty()) saved(context).edit().putString(LIST, JSONArray(coming).toString()).apply()
    due.filter { Duration.between(timeOf(it), now) < TOO_LATE }.forEach { show(context, it) }
    wakeForNext(context)
  }

  fun show(context: Context, reminder: JSONObject) {
    val open = Intent(Intent.ACTION_VIEW, Uri.parse(reminder.getString("link")))
      .setPackage(context.packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    val kind = reminder.getString("kind")
    val text = reminder.getString("text")
    val notification = Notification.Builder(context, CHANNEL)
      .setSmallIcon(R.drawable.planner_reminder)
      .setColor(0xFF1F1F1E.toInt())
      .setContentTitle(reminder.getString("title"))
      .setContentText(text)
      .setStyle(Notification.BigTextStyle().bigText(text))
      .setContentIntent(PendingIntent.getActivity(context, kind.hashCode(), open, FLAGS))
      .setCategory(Notification.CATEGORY_REMINDER)
      .setAutoCancel(true)
      .build()
    // The tag replaces an old reminder of the same kind, so they never pile up. Without the permission, Android shows nothing.
    context.getSystemService(NotificationManager::class.java).notify(kind, 1, notification)
  }

  private fun wakeForNext(context: Context) {
    val alarms = context.getSystemService(AlarmManager::class.java)
    val wake = PendingIntent.getBroadcast(context, 0, Intent(context, ReminderReceiver::class.java), FLAGS)
    alarms.cancel(wake)
    val next = read(context).minOfOrNull { timeOf(it) } ?: return
    val at = next.atZone(ZoneId.systemDefault()).toInstant().toEpochMilli()
    // The user chose the hour, so it comes at that minute. Without the permission, Android can bring it some minutes later.
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarms.canScheduleExactAlarms()) {
      alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, wake)
    } else {
      alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, wake)
    }
  }

  private fun read(context: Context): List<JSONObject> {
    val list = JSONArray(saved(context).getString(LIST, "[]"))
    return List(list.length()) { list.getJSONObject(it) }
  }

  private fun timeOf(reminder: JSONObject) = LocalDateTime.parse(reminder.getString("at"))

  private const val FLAGS = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
}
