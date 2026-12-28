package app.planner

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import app.planner.ui.PlannerApp
import app.planner.ui.PlannerTheme

class MainActivity : ComponentActivity() {
    private val model by viewModels<PlannerModel> {
        viewModelFactory {
            initializer { PlannerModel((application as PlannerApplication).store) }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        setContent {
            PlannerTheme {
                PlannerApp(model)
            }
        }
    }
}
