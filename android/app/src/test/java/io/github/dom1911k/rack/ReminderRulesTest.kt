package io.github.dom1911k.rack

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDate
import java.time.LocalDateTime

/** The same cases as src/engine/reminder.test.ts, so the phone and the app agree. */
class ReminderRulesTest {
    private val from = ReminderRules.minutes("21:30")
    private val to = ReminderRules.minutes("08:00")

    @Test fun quietHoursGoOverMidnight() {
        assertFalse(ReminderRules.inQuiet(ReminderRules.minutes("21:29"), from, to))
        assertTrue(ReminderRules.inQuiet(ReminderRules.minutes("21:30"), from, to))
        assertTrue(ReminderRules.inQuiet(ReminderRules.minutes("03:00"), from, to))
        assertTrue(ReminderRules.inQuiet(ReminderRules.minutes("07:59"), from, to))
        assertFalse(ReminderRules.inQuiet(ReminderRules.minutes("08:00"), from, to))
    }

    @Test fun ringsFortyFiveMinutesAfterTheMealTodayOrTomorrow() {
        val noon = LocalDateTime.of(2026, 12, 17, 12, 0)
        assertEquals(LocalDateTime.of(2026, 12, 17, 13, 45), ReminderRules.nextAt(noon, "13:00", 45))
        val after = LocalDateTime.of(2026, 12, 17, 14, 0)
        assertEquals(LocalDateTime.of(2026, 12, 18, 13, 45), ReminderRules.nextAt(after, "13:00", 45))
        // Exactly at the time: that one has just rung, the next is tomorrow.
        assertEquals(LocalDateTime.of(2026, 12, 18, 13, 45), ReminderRules.nextAt(LocalDateTime.of(2026, 12, 17, 13, 45), "13:00", 45))
    }

    @Test fun onlyForAMealNotLoggedAtMostThreeADay() {
        assertTrue(ReminderRules.shouldRing(logged = false, quiet = false, sentToday = 0, maxPerDay = 3))
        assertFalse(ReminderRules.shouldRing(logged = true, quiet = false, sentToday = 0, maxPerDay = 3))
        assertFalse(ReminderRules.shouldRing(logged = false, quiet = true, sentToday = 0, maxPerDay = 3))
        assertFalse(ReminderRules.shouldRing(logged = false, quiet = false, sentToday = 3, maxPerDay = 3))
    }

    @Test fun theDayStartsAtFour() {
        assertEquals(LocalDate.of(2026, 12, 16), ReminderRules.appDay(LocalDateTime.of(2026, 12, 17, 3, 59)))
        assertEquals(LocalDate.of(2026, 12, 17), ReminderRules.appDay(LocalDateTime.of(2026, 12, 17, 4, 0)))
    }

    @Test fun weekendUsualOnSaturdayAndSunday() {
        val m = ReminderMeal("breakfast", "Breakfast", "09:00", true, "Oats", "Pancakes")
        assertEquals("Oats", m.usualOn(LocalDate.of(2026, 12, 18))) // Friday
        assertEquals("Pancakes", m.usualOn(LocalDate.of(2026, 12, 19))) // Saturday
        assertEquals("Pancakes", m.usualOn(LocalDate.of(2026, 12, 20))) // Sunday
    }
}
