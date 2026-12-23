package app.blockit.focus.domain

import java.time.DayOfWeek
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZonedDateTime

object FocusTime {
    fun remainingMillis(endEpochMs: Long, nowEpochMs: Long): Long =
        (endEpochMs - nowEpochMs).coerceAtLeast(0L)

    enum class PomodoroPhase { FOCUS, SHORT_BREAK, LONG_BREAK }

    data class PomodoroConfig(
        val focusMinutes: Int = 25,
        val shortBreakMinutes: Int = 5,
        val longBreakMinutes: Int = 15,
        val longBreakEvery: Int = 4
    ) {
        init {
            require(focusMinutes > 0)
            require(shortBreakMinutes > 0)
            require(longBreakMinutes > 0)
            require(longBreakEvery > 0)
        }
    }

    data class PomodoroStep(val phase: PomodoroPhase, val durationMinutes: Int, val completedFocusCycles: Int)

    fun nextPomodoroStep(completedFocusCycles: Int, config: PomodoroConfig = PomodoroConfig()): PomodoroStep {
        require(completedFocusCycles >= 0)
        val nextCycle = completedFocusCycles + 1
        return if (nextCycle % config.longBreakEvery == 0) {
            PomodoroStep(PomodoroPhase.LONG_BREAK, config.longBreakMinutes, nextCycle)
        } else {
            PomodoroStep(PomodoroPhase.SHORT_BREAK, config.shortBreakMinutes, nextCycle)
        }
    }

    fun nextFocusStep(completedFocusCycles: Int, config: PomodoroConfig = PomodoroConfig()): PomodoroStep =
        PomodoroStep(PomodoroPhase.FOCUS, config.focusMinutes, completedFocusCycles)

    fun currentStreak(completionDates: Set<LocalDate>, today: LocalDate): Int {
        if (completionDates.isEmpty()) return 0
        var cursor = if (today in completionDates) today else today.minusDays(1)
        if (cursor !in completionDates) return 0
        var streak = 0
        while (cursor in completionDates) {
            streak++
            cursor = cursor.minusDays(1)
        }
        return streak
    }

    data class WeeklyRoutine(
        val start: LocalTime,
        val end: LocalTime,
        val days: Set<DayOfWeek>,
        val enabled: Boolean = true
    )

    fun nextRoutineStart(routine: WeeklyRoutine, now: ZonedDateTime): ZonedDateTime? {
        if (!routine.enabled || routine.days.isEmpty() || routine.start == routine.end) return null
        return (0L..7L)
            .map { now.toLocalDate().plusDays(it) }
            .filter { it.dayOfWeek in routine.days }
            .map { it.atTime(routine.start).atZone(now.zone) }
            .firstOrNull { it.isAfter(now) }
    }

    fun routineContains(routine: WeeklyRoutine, time: ZonedDateTime): Boolean {
        if (!routine.enabled || routine.days.isEmpty() || routine.start == routine.end) return false
        val localTime = time.toLocalTime()
        return if (routine.end > routine.start) {
            time.dayOfWeek in routine.days && !localTime.isBefore(routine.start) && localTime.isBefore(routine.end)
        } else {
            (time.dayOfWeek in routine.days && !localTime.isBefore(routine.start)) ||
                (time.minusDays(1).dayOfWeek in routine.days && localTime.isBefore(routine.end))
        }
    }
}
