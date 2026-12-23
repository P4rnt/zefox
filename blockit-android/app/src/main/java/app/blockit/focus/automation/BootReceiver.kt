package app.blockit.focus.automation

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        val accepted = setOf(Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_TIME_CHANGED, Intent.ACTION_TIMEZONE_CHANGED)
        if (intent?.action !in accepted) return
        val prefs = context.getSharedPreferences("blockit_local", Context.MODE_PRIVATE)
        val endTime = prefs.getLong("session_end_ms", 0L)
        if (endTime > 0L && endTime <= System.currentTimeMillis()) {
            prefs.edit().remove("session_end_ms").apply()
        }
        // The routine scheduler will re-register future alarms from persisted routine data.
    }
}
