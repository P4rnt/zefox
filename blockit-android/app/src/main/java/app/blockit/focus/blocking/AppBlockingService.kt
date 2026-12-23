package app.blockit.focus.blocking

import android.accessibilityservice.AccessibilityService
import android.graphics.Color
import android.graphics.PixelFormat
import android.view.Gravity
import android.view.WindowManager
import android.view.accessibility.AccessibilityEvent
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView

class AppBlockingService : AccessibilityService() {
    private var overlay: FrameLayout? = null
    private var blockedPackage: String? = null
    private val essentialPackages = setOf(
        "com.android.systemui", "com.android.settings",
        "com.google.android.permissioncontroller", "com.android.permissioncontroller",
        "com.android.phone", "com.google.android.dialer"
    )

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event?.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return
        val packageName = event.packageName?.toString() ?: return
        val prefs = getSharedPreferences("blockit_local", MODE_PRIVATE)
        val sessionEnd = prefs.getLong("session_end_ms", 0L)
        val selected = prefs.getStringSet("blocked_packages", emptySet()) ?: emptySet()

        if (sessionEnd <= System.currentTimeMillis()) {
            removeBlockingOverlay()
            return
        }
        if (packageName == this.packageName || packageName in essentialPackages || packageName !in selected) {
            if (packageName != blockedPackage) removeBlockingOverlay()
            return
        }
        if (blockedPackage != packageName || overlay == null) showBlockingOverlay(packageName)
    }

    private fun showBlockingOverlay(packageName: String) {
        removeBlockingOverlay()
        blockedPackage = packageName
        val root = FrameLayout(this).apply { setBackgroundColor(Color.rgb(17, 17, 17)) }
        val content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(48, 48, 48, 48)
        }
        content.addView(TextView(this).apply {
            text = "FOCUS SESSION ACTIVE"
            textSize = 13f
            setTextColor(Color.rgb(255, 90, 31))
            gravity = Gravity.CENTER
        })
        content.addView(TextView(this).apply {
            text = "This app is blocked until your focus session ends. Return to your task."
            textSize = 20f
            setTextColor(Color.rgb(245, 243, 238))
            gravity = Gravity.CENTER
            setPadding(0, 24, 0, 28)
        })
        content.addView(Button(this).apply {
            text = "BACK TO FOCUS"
            setOnClickListener { performGlobalAction(GLOBAL_ACTION_BACK); removeBlockingOverlay() }
        })
        root.addView(content, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))
        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
            WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        ).apply { gravity = Gravity.TOP or Gravity.START }
        try {
            (getSystemService(WINDOW_SERVICE) as WindowManager).addView(root, params)
            overlay = root
        } catch (_: Exception) {
            overlay = null
        }
    }

    private fun removeBlockingOverlay() {
        val current = overlay ?: return
        try { (getSystemService(WINDOW_SERVICE) as WindowManager).removeView(current) } catch (_: Exception) { }
        overlay = null
        blockedPackage = null
    }

    override fun onInterrupt() { removeBlockingOverlay() }
    override fun onDestroy() { removeBlockingOverlay(); super.onDestroy() }
}
