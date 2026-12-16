package io.github.dom1911k.rack

import android.content.Context
import org.json.JSONObject

/** The rest timer's state. Pure, so the arithmetic can be unit-tested. */
data class RestTimer(
    val running: Boolean = false,
    val startedAt: Long = 0,
    val endAt: Long = 0,
    /** The full length, including any +30 s. */
    val seconds: Int = 0,
    val title: String = "Rest",
    val text: String = "",
) {
    /** +30 s adds to what's left; after the end it starts from now. */
    fun extend(by: Int, now: Long): RestTimer =
        if (!running) this else copy(endAt = maxOf(endAt, now) + by * 1000L, seconds = seconds + by)

    fun stop(): RestTimer = copy(running = false)

    /** The two wake-ups (handler and alarm) may both arrive: only the first one at the end rings. */
    fun dueAt(now: Long): Boolean = running && now >= endAt - EARLY_MS

    fun json(): JSONObject = JSONObject()
        .put("running", running).put("startedAt", startedAt).put("endAt", endAt)
        .put("seconds", seconds).put("title", title).put("text", text)

    companion object {
        /** An alarm may arrive a few milliseconds early; that still counts. */
        const val EARLY_MS = 300L

        fun start(seconds: Int, title: String, text: String, now: Long): RestTimer {
            val s = seconds.coerceIn(5, 60 * 60)
            return RestTimer(true, now, now + s * 1000L, s, title, text)
        }

        fun fromJson(o: JSONObject?): RestTimer = if (o == null) RestTimer() else RestTimer(
            o.optBoolean("running"), o.optLong("startedAt"), o.optLong("endAt"), o.optInt("seconds"),
            o.optString("title", "Rest"), o.optString("text"),
        )
    }
}

/** How the last ring went: for the phone test. */
data class RingReport(
    val dueAt: Long,
    val firedAt: Long,
    val screenOn: Boolean,
    val appVisible: Boolean,
    val seconds: Int,
    val vibrated: Boolean,
    val sound: Boolean,
) {
    fun json(): JSONObject = JSONObject()
        .put("dueAt", dueAt).put("firedAt", firedAt).put("screenOn", screenOn).put("appVisible", appVisible)
        .put("seconds", seconds).put("vibrated", vibrated).put("sound", sound)
}

/** Kept in the app's private settings, so the timer survives Android ending the app. */
object RestTimerStore {
    private fun prefs(ctx: Context) = ctx.applicationContext.getSharedPreferences("rest_timer", Context.MODE_PRIVATE)

    fun read(ctx: Context): RestTimer = RestTimer.fromJson(prefs(ctx).getString("state", null)?.let { runCatching { JSONObject(it) }.getOrNull() })

    fun write(ctx: Context, t: RestTimer) {
        prefs(ctx).edit().putString("state", t.json().toString()).commit()
    }

    fun lastRing(ctx: Context): JSONObject? = prefs(ctx).getString("lastRing", null)?.let { runCatching { JSONObject(it) }.getOrNull() }

    fun saveRing(ctx: Context, r: RingReport) {
        prefs(ctx).edit().putString("lastRing", r.json().toString()).commit()
    }

    /** What the app sees: the timer plus how the last ring went. */
    fun json(ctx: Context): JSONObject = read(ctx).json().put("lastRing", lastRing(ctx) ?: JSONObject.NULL)
}
