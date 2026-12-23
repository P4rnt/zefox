package app.blockit.focus.domain

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import java.time.LocalDate

class FocusTimeTest {
    @Test fun remainingTimeNeverBecomesNegative() {
        assertEquals(5_000L, FocusTime.remainingMillis(10_000L, 5_000L))
        assertEquals(0L, FocusTime.remainingMillis(5_000L, 10_000L))
    }

    @Test fun pomodoroUsesLongBreakAfterFourthCompletedFocusCycle() {
        assertEquals(FocusTime.PomodoroPhase.SHORT_BREAK, FocusTime.nextPomodoroStep(0).phase)
        assertEquals(5, FocusTime.nextPomodoroStep(0).durationMinutes)
        assertEquals(FocusTime.PomodoroPhase.LONG_BREAK, FocusTime.nextPomodoroStep(3).phase)
        assertEquals(15, FocusTime.nextPomodoroStep(3).durationMinutes)
    }

    @Test fun streakCanContinueFromYesterdayWhenTodayIsNotYetComplete() {
        val today = LocalDate.of(2026, 12, 23)
        val dates = setOf(today.minusDays(1), today.minusDays(2), today.minusDays(3))
        assertEquals(3, FocusTime.currentStreak(dates, today))
        assertEquals(0, FocusTime.currentStreak(emptySet(), today))
    }

    @Test fun disabledOrEmptyRoutineHasNoNextStart() {
        val now = java.time.ZonedDateTime.parse("2026-12-23T08:00:00+05:30[Asia/Kolkata]")
        assertNull(FocusTime.nextRoutineStart(FocusTime.WeeklyRoutine(
            start = java.time.LocalTime.of(9, 0),
            end = java.time.LocalTime.of(10, 0),
            days = emptySet()
        ), now))
    }
}
