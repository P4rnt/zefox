package app.blockit.focus

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Analytics
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.EmojiEvents
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.util.Locale

private val Accent = Color(0xFFFF5A1F)
private val Ink = Color(0xFF111111)
private val SurfaceDark = Color(0xFF202020)
private val Paper = Color(0xFFF5F3EE)
private val Muted = Color(0xFF929292)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { BlockitApp() }
    }
}

private enum class Destination(val label: String) {
    HOME("Home"), ROUTINES("Routines"), INSIGHTS("Insights"), PROGRESS("Progress"), SETTINGS("Settings")
}

private data class InstalledApp(val label: String, val packageName: String)

@Composable
private fun BlockitApp() {
    val context = LocalContext.current
    var destination by remember { mutableStateOf(Destination.HOME) }
    var showAppPicker by remember { mutableStateOf(false) }
    var pomodoro by remember { mutableStateOf(false) }

    MaterialTheme(
        colorScheme = darkColorScheme(
            primary = Accent,
            onPrimary = Color.White,
            background = Ink,
            surface = SurfaceDark,
            onSurface = Paper,
            onBackground = Paper,
            secondary = Muted
        )
    ) {
        Scaffold(
            containerColor = Ink,
            bottomBar = {
                NavigationBar(containerColor = SurfaceDark, contentColor = Paper) {
                    val icons = listOf(Icons.Default.Home, Icons.Default.CalendarMonth, Icons.Default.Analytics, Icons.Default.EmojiEvents, Icons.Default.Settings)
                    Destination.entries.forEachIndexed { index, item ->
                        NavigationBarItem(
                            selected = destination == item,
                            onClick = { destination = item },
                            icon = { Icon(icons[index], contentDescription = item.label) },
                            label = { Text(item.label, fontSize = 10.sp) },
                            colors = NavigationBarItemDefaults.colors(
                                selectedIconColor = Accent,
                                selectedTextColor = Accent,
                                indicatorColor = Accent.copy(alpha = 0.15f),
                                unselectedIconColor = Muted,
                                unselectedTextColor = Muted
                            )
                        )
                    }
                }
            }
        ) { padding ->
            Box(Modifier.fillMaxSize().padding(padding)) {
                when (destination) {
                    Destination.HOME -> HomeScreen(onChooseApps = { showAppPicker = true }, pomodoro = pomodoro, onPomodoroChange = { pomodoro = it })
                    Destination.ROUTINES -> RoutinesScreen()
                    Destination.INSIGHTS -> InsightsScreen()
                    Destination.PROGRESS -> ProgressScreen()
                    Destination.SETTINGS -> SettingsScreen()
                }
            }
        }
        if (showAppPicker) AppPickerDialog(onDismiss = { showAppPicker = false })
    }
}

@Composable
private fun HomeScreen(onChooseApps: () -> Unit, pomodoro: Boolean, onPomodoroChange: (Boolean) -> Unit) {
    val context = LocalContext.current
    val prefs = remember { context.getSharedPreferences("blockit_local", Context.MODE_PRIVATE) }
    var durationMinutes by remember { mutableFloatStateOf(prefs.getInt("last_duration_minutes", 25).toFloat()) }
    var endTime by remember { mutableLongStateOf(prefs.getLong("session_end_ms", 0L)) }
    var remaining by remember { mutableLongStateOf((endTime - System.currentTimeMillis()).coerceAtLeast(0L)) }
    var running by remember { mutableStateOf(endTime > System.currentTimeMillis()) }

    LaunchedEffect(endTime) {
        while (endTime > 0L) {
            remaining = (endTime - System.currentTimeMillis()).coerceAtLeast(0L)
            running = remaining > 0L
            if (!running) {
                prefs.edit().remove("session_end_ms").apply()
                endTime = 0L
                break
            }
            delay(1000L)
        }
    }

    val blockedCount = prefs.getStringSet("blocked_packages", emptySet())?.size ?: 0
    val totalSeconds = remaining / 1000L
    val timerText = String.format(Locale.getDefault(), "%02d:%02d:%02d", totalSeconds / 3600, (totalSeconds % 3600) / 60, totalSeconds % 60)

    Column(
        modifier = Modifier.fillMaxSize().background(Ink).padding(horizontal = 22.dp, vertical = 18.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Column {
                Text("BLOCKIT", color = Paper, fontSize = 22.sp, fontWeight = FontWeight.Black, letterSpacing = 2.sp)
                Text("Make time intentional.", color = Muted, fontSize = 13.sp)
            }
            Surface(color = SurfaceDark, shape = CircleShape) {
                Text("LOCAL", color = Accent, fontSize = 10.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp))
            }
        }
        Spacer(Modifier.height(30.dp))
        Text(if (running) "FOCUS IN PROGRESS" else "READY WHEN YOU ARE", color = Muted, fontSize = 11.sp, letterSpacing = 2.sp)
        Spacer(Modifier.height(18.dp))
        Box(modifier = Modifier.size(250.dp).background(SurfaceDark, CircleShape), contentAlignment = Alignment.Center) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(if (running) timerText else durationMinutes.toInt().toString() + " min", color = Paper, fontSize = if (running) 38.sp else 44.sp, fontWeight = FontWeight.Medium)
                Text(if (running) "REMAINING" else "FOCUS DURATION", color = Muted, fontSize = 10.sp, letterSpacing = 2.sp)
            }
        }
        Spacer(Modifier.height(22.dp))
        if (!running) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf(25, 45, 60, 90).forEach { minutes ->
                    FilterChip(
                        selected = durationMinutes.toInt() == minutes,
                        onClick = { durationMinutes = minutes.toFloat() },
                        label = { Text(minutes.toString() + "m") },
                        colors = FilterChipDefaults.filterChipColors(selectedContainerColor = Accent, selectedLabelColor = Color.White)
                    )
                }
            }
            Slider(value = durationMinutes, onValueChange = { durationMinutes = it }, valueRange = 5f..180f, steps = 34, colors = SliderDefaults.colors(thumbColor = Accent, activeTrackColor = Accent))
            Text("Custom duration: " + durationMinutes.toInt() + " minutes", color = Muted, fontSize = 12.sp)
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text("Pomodoro", color = Paper, fontSize = 14.sp)
                Spacer(Modifier.width(10.dp))
                Switch(checked = pomodoro, onCheckedChange = onPomodoroChange, colors = SwitchDefaults.colors(checkedThumbColor = Color.White, checkedTrackColor = Accent))
            }
        } else {
            Text("Your selected apps are being protected.", color = Muted, fontSize = 12.sp)
        }
        Spacer(Modifier.height(14.dp))
        Button(
            onClick = {
                if (running) {
                    prefs.edit().remove("session_end_ms").apply()
                    endTime = 0L
                    remaining = 0L
                    running = false
                } else {
                    val minutes = if (pomodoro) 25 else durationMinutes.toInt()
                    val newEnd = System.currentTimeMillis() + minutes * 60_000L
                    prefs.edit().putLong("session_end_ms", newEnd).putInt("last_duration_minutes", minutes).apply()
                    endTime = newEnd
                    remaining = minutes * 60_000L
                    running = true
                }
            },
            modifier = Modifier.fillMaxWidth().height(54.dp),
            colors = ButtonDefaults.buttonColors(containerColor = Accent, contentColor = Color.White),
            shape = RoundedCornerShape(16.dp)
        ) {
            Text(if (running) "END SESSION" else if (pomodoro) "START POMODORO" else "START FOCUS", fontWeight = FontWeight.Bold, letterSpacing = 1.sp)
        }
        Spacer(Modifier.height(12.dp))
        OutlinedButton(onClick = onChooseApps, modifier = Modifier.fillMaxWidth().height(50.dp), shape = RoundedCornerShape(16.dp)) {
            Text("Choose apps to block  •  " + blockedCount + " selected", color = Paper)
        }
        Spacer(Modifier.height(20.dp))
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Metric("TODAY'S FOCUS", prefs.getInt("today_focus_minutes", 0).toString() + " min")
            Metric("BLOCKED APPS", blockedCount.toString())
            Metric("MODE", if (pomodoro) "POMO" else "FOCUS")
        }
    }
}

@Composable
private fun Metric(label: String, value: String) {
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Text(value, color = Paper, fontSize = 17.sp, fontWeight = FontWeight.Bold)
        Text(label, color = Muted, fontSize = 9.sp)
    }
}

@Composable
private fun AppPickerDialog(onDismiss: () -> Unit) {
    val context = LocalContext.current
    val prefs = remember { context.getSharedPreferences("blockit_local", Context.MODE_PRIVATE) }
    val apps = remember {
        val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        val resolved = if (Build.VERSION.SDK_INT >= 33) {
            context.packageManager.queryIntentActivities(intent, PackageManager.ResolveInfoFlags.of(0))
        } else {
            @Suppress("DEPRECATION")
            context.packageManager.queryIntentActivities(intent, 0)
        }
        resolved.mapNotNull {
            val packageName = it.activityInfo?.packageName ?: return@mapNotNull null
            if (packageName == context.packageName) null else InstalledApp(it.loadLabel(context.packageManager).toString(), packageName)
        }.distinctBy { it.packageName }.sortedBy { it.label.lowercase() }
    }
    val selected = remember { mutableStateListOf<String>().apply { addAll(prefs.getStringSet("blocked_packages", emptySet()) ?: emptySet()) } }
    var query by remember { mutableStateOf("") }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Choose apps to block") },
        text = {
            Column(Modifier.heightIn(max = 480.dp)) {
                OutlinedTextField(value = query, onValueChange = { query = it }, label = { Text("Search installed apps") }, singleLine = true)
                Spacer(Modifier.height(8.dp))
                LazyColumn {
                    items(apps.filter { it.label.contains(query, ignoreCase = true) }) { app ->
                        Row(Modifier.fillMaxWidth().clickable {
                            if (selected.contains(app.packageName)) selected.remove(app.packageName) else selected.add(app.packageName)
                        }.padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                            Checkbox(checked = selected.contains(app.packageName), onCheckedChange = {
                                if (it) selected.add(app.packageName) else selected.remove(app.packageName)
                            })
                            Text(app.label, modifier = Modifier.weight(1f))
                        }
                    }
                }
            }
        },
        confirmButton = {
            TextButton(onClick = { prefs.edit().putStringSet("blocked_packages", selected.toSet()).apply(); onDismiss() }) { Text("SAVE", color = Accent) }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("CANCEL") } }
    )
}

@Composable
private fun RoutinesScreen() {
    Column(Modifier.fillMaxSize().background(Ink).padding(22.dp)) {
        Text("Routines", color = Paper, fontSize = 28.sp, fontWeight = FontWeight.Bold)
        Text("Build a repeatable focus schedule.", color = Muted)
        Spacer(Modifier.height(24.dp))
        Surface(color = SurfaceDark, shape = RoundedCornerShape(18.dp)) {
            Column(Modifier.padding(18.dp)) {
                Text("Routine scheduling", color = Paper, fontWeight = FontWeight.SemiBold)
                Spacer(Modifier.height(6.dp))
                Text("Create recurring focus windows. Scheduling controls are being connected to the Android alarm engine.", color = Muted, fontSize = 13.sp)
            }
        }
    }
}

@Composable
private fun InsightsScreen() {
    val context = LocalContext.current
    Column(Modifier.fillMaxSize().background(Ink).padding(22.dp)) {
        Text("Insights", color = Paper, fontSize = 28.sp, fontWeight = FontWeight.Bold)
        Text("Understand where your time goes.", color = Muted)
        Spacer(Modifier.height(22.dp))
        Surface(color = SurfaceDark, shape = RoundedCornerShape(18.dp)) {
            Column(Modifier.padding(18.dp)) {
                Text("Screen-time access", color = Paper, fontWeight = FontWeight.SemiBold)
                Text("Android requires Usage Access permission before BLOCKIT can show app usage reports.", color = Muted, fontSize = 13.sp)
                Spacer(Modifier.height(12.dp))
                Button(onClick = { context.startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)) }, colors = ButtonDefaults.buttonColors(containerColor = Accent)) {
                    Text("OPEN USAGE ACCESS SETTINGS")
                }
            }
        }
    }
}

@Composable
private fun ProgressScreen() {
    val context = LocalContext.current
    val prefs = remember { context.getSharedPreferences("blockit_local", Context.MODE_PRIVATE) }
    val dao = remember { (context.applicationContext as BlockitApplication).database.blockitDao() }
    val scope = rememberCoroutineScope()
    val habits by dao.observeHabits().collectAsState(initial = emptyList())
    val today = java.time.LocalDate.now().toString()
    val completions by dao.observeCompletionsForDate(today).collectAsState(initial = emptyList())
    val completedIds = remember(completions) { completions.map { it.habitId }.toSet() }
    var showAdd by remember { mutableStateOf(false) }
    var newHabit by remember { mutableStateOf("") }

    Column(Modifier.fillMaxSize().background(Ink).padding(22.dp)) {
        Text("Progress", color = Paper, fontSize = 28.sp, fontWeight = FontWeight.Bold)
        Text("Small sessions build lasting consistency.", color = Muted)
        Spacer(Modifier.height(18.dp))
        Surface(color = SurfaceDark, shape = RoundedCornerShape(18.dp)) {
            Column(Modifier.fillMaxWidth().padding(20.dp)) {
                Text("FOCUS TOWER", color = Muted, fontSize = 11.sp, letterSpacing = 2.sp)
                Spacer(Modifier.height(8.dp))
                Text(prefs.getInt("completed_sessions", 0).toString() + " sessions", color = Paper, fontSize = 30.sp, fontWeight = FontWeight.Bold)
                Text("Complete focus sessions to build your consistency.", color = Muted, fontSize = 13.sp)
            }
        }
        Spacer(Modifier.height(18.dp))
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Text("Daily habits", color = Paper, fontSize = 20.sp, fontWeight = FontWeight.SemiBold)
            TextButton(onClick = { showAdd = true }) { Text("+ ADD", color = Accent) }
        }
        Text(completedIds.size.toString() + " of " + habits.size + " completed today", color = Muted, fontSize = 12.sp)
        Spacer(Modifier.height(8.dp))
        if (habits.isEmpty()) {
            Text("Add your first habit to start tracking daily consistency.", color = Muted, fontSize = 13.sp)
        } else {
            LazyColumn {
                items(habits, key = { it.id }) { habit ->
                    Row(
                        Modifier.fillMaxWidth().padding(vertical = 5.dp).background(SurfaceDark, RoundedCornerShape(12.dp)).padding(horizontal = 12.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Checkbox(
                            checked = habit.id in completedIds,
                            onCheckedChange = { checked ->
                                scope.launch {
                                    if (checked) dao.completeHabit(app.blockit.focus.data.HabitCompletionEntity(habit.id, today, System.currentTimeMillis()))
                                    else dao.removeHabitCompletion(habit.id, today)
                                }
                            },
                            colors = CheckboxDefaults.colors(checkedColor = Accent)
                        )
                        Text(habit.title, color = Paper, modifier = Modifier.weight(1f))
                    }
                }
            }
        }
    }
    if (showAdd) {
        AlertDialog(
            onDismissRequest = { showAdd = false },
            title = { Text("New habit") },
            text = { OutlinedTextField(value = newHabit, onValueChange = { newHabit = it }, label = { Text("Habit name") }, singleLine = true) },
            confirmButton = {
                TextButton(onClick = {
                    val title = newHabit.trim()
                    if (title.isNotEmpty()) scope.launch {
                        dao.saveHabit(app.blockit.focus.data.HabitEntity(title = title, createdAtEpochMs = System.currentTimeMillis()))
                        newHabit = ""
                        showAdd = false
                    }
                }) { Text("SAVE", color = Accent) }
            },
            dismissButton = { TextButton(onClick = { showAdd = false }) { Text("CANCEL") } }
        )
    }
}

@Composable
private fun SettingsScreen() {
    val context = LocalContext.current
    Column(Modifier.fillMaxSize().background(Ink).padding(22.dp)) {
        Text("Settings", color = Paper, fontSize = 28.sp, fontWeight = FontWeight.Bold)
        Text("Permissions and privacy controls.", color = Muted)
        Spacer(Modifier.height(22.dp))
        listOf(
            "Accessibility service" to Settings.ACTION_ACCESSIBILITY_SETTINGS,
            "Usage access" to Settings.ACTION_USAGE_ACCESS_SETTINGS
        ).forEach { (label, action) ->
            Surface(color = SurfaceDark, shape = RoundedCornerShape(14.dp), modifier = Modifier.fillMaxWidth().padding(bottom = 10.dp).clickable {
                context.startActivity(Intent(action))
            }) {
                Row(Modifier.padding(18.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(label, color = Paper)
                    Text("OPEN", color = Accent, fontWeight = FontWeight.Bold)
                }
            }
        }
        Spacer(Modifier.height(12.dp))
        Text("Your focus configuration is stored on this device. No account is required.", color = Muted, fontSize = 12.sp)
    }
}
