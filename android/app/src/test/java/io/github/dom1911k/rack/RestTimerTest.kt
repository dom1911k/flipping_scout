package io.github.dom1911k.rack

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class RestTimerTest {
    private val t0 = 1_000_000L

    @Test
    fun startsWithTheFullLength() {
        val t = RestTimer.start(180, "Rest", "Next: set 2", t0)
        assertTrue(t.running)
        assertEquals(t0 + 180_000, t.endAt)
        assertEquals(180, t.seconds)
    }

    @Test
    fun plusThirtyAddsToWhatIsLeft() {
        val t = RestTimer.start(90, "Rest", "", t0).extend(30, t0 + 40_000)
        assertEquals(t0 + 120_000, t.endAt)
        assertEquals(120, t.seconds)
    }

    @Test
    fun plusThirtyAfterTheEndStartsFromNow() {
        val t = RestTimer.start(60, "Rest", "", t0).extend(30, t0 + 75_000)
        assertEquals(t0 + 105_000, t.endAt)
    }

    @Test
    fun ringsOnlyOnceAndOnlyAtTheEnd() {
        val t = RestTimer.start(60, "Rest", "", t0)
        assertFalse(t.dueAt(t0 + 59_000))
        assertTrue(t.dueAt(t0 + 59_800)) // an alarm a moment early still counts
        assertTrue(t.dueAt(t0 + 61_000))
        assertFalse(t.stop().dueAt(t0 + 61_000)) // the second wake-up finds it already rung
        assertFalse(t.stop().extend(30, t0).running) // +30 s on a stopped timer does nothing
    }

    @Test
    fun keepsLengthWithinSensibleBounds() {
        assertEquals(5, RestTimer.start(0, "Rest", "", t0).seconds)
        assertEquals(3600, RestTimer.start(99_999, "Rest", "", t0).seconds)
    }
}
