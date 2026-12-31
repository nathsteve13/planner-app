package app.planner.reminders

import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONObject

class RemindersModule : Module() {
  private val context get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("Reminders")
    Function("schedule") { list: String, channelName: String -> Reminders.schedule(context, list, channelName) }
    Function("show") { reminder: String -> Reminders.show(context, JSONObject(reminder)) }
  }
}
