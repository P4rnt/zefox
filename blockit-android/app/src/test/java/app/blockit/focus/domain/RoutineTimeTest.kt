package app.blockit.focus.domain

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.DayOfWeek
import java.time.LocalTime
import java.time.ZonedDateTime

class RoutineTimeTest {
    @Test fun overnightRoutineContinuesIntoFollowingMorning() {
        val routine = FocusTime.WeeklyRoutine(
            start = LocalTime.of(22, 0),
            end = LocalTime.of(6, 0),
            days = setOf(DayOfWeek.MONDAY)
        )
        val mondayNight = ZonedDateTime.parse("2026-12-21T23:00:00+05:30[Asia/Kolkata]")
        val tuesdayMorning = ZonedDateTime.parse("2026-12-22T05:30:00+05:30[Asia/Kolkata]")
        val tuesdayAfter = ZonedDateTime.parse("2026-12-22T06:00:00+05:30[Asia/Kolkata]")
        assertTrue(FocusTime.routineContains(routine, mondayNight))
        assertTrue(FocusTime.routineContains(routine, tuesdayMorning))
        assertFalse(FocusTime.routineContains(routine, tuesdayAfter))
    }
}
