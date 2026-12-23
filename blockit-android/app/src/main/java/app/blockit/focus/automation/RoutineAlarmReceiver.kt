package app.blockit.focus.automation

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class RoutineAlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        val routineId = intent?.getStringExtra(EXTRA_ROUTINE_ID) ?: return
        context.getSharedPreferences("blockit_local", Context.MODE_PRIVATE).edit()
            .putString("last_routine_alarm_id", routineId)
            .putLong("last_routine_alarm_at", System.currentTimeMillis())
            .apply()
    }
    companion object { const val EXTRA_ROUTINE_ID = "app.blockit.focus.extra.ROUTINE_ID" }
}
