package io.github.dom1911k.rack

import org.junit.Assert.assertEquals
import org.junit.Test
import java.time.ZoneId
import java.time.ZonedDateTime

class BackupPlanTest {
    private val berlin = ZoneId.of("Europe/Berlin")
    private fun at(h: Int, m: Int) = ZonedDateTime.of(2026, 12, 16, h, m, 0, 0, berlin).toInstant().toEpochMilli()

    @Test
    fun namesOneFilePerDayAndTimestampsTheBeforeRestoreCopy() {
        assertEquals("rack-2026-12-16.json", BackupPlan.fileName("daily", "2026-12-16", at(21, 2), berlin))
        assertEquals("before-restore-2026-12-16-2102.json", BackupPlan.fileName("before-restore", "2026-12-16", at(21, 2), berlin))
    }

    @Test
    fun keepsTheNewestSevenDaysAndThreeBeforeRestoreCopies() {
        val daily = (1..10).map { BackupPlan.File(it.toLong(), "rack-2026-12-%02d.json".format(it), it * 1000L) }
        val before = (1..5).map { BackupPlan.File(100L + it, "before-restore-2026-12-0$it-1200.json", it * 1000L) }
        val gone = BackupPlan.toDelete(daily + before, keep = 7).map { it.name }.toSet()
        assertEquals(setOf("rack-2026-12-01.json", "rack-2026-12-02.json", "rack-2026-12-03.json",
            "before-restore-2026-12-01-1200.json", "before-restore-2026-12-02-1200.json"), gone)
    }

    @Test
    fun fewerFilesThanKeptDeletesNothing() {
        val files = (1..3).map { BackupPlan.File(it.toLong(), "rack-2026-12-0$it.json", 0) }
        assertEquals(emptyList<BackupPlan.File>(), BackupPlan.toDelete(files, keep = 7))
    }
}
