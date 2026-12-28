package app.planner

import android.app.Application
import app.planner.data.PlannerStore

class PlannerApplication : Application() {
    /** One database for the whole app. */
    val store: PlannerStore by lazy { PlannerStore.open(this) }
}
