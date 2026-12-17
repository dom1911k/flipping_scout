package io.github.dom1911k.rack

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import org.json.JSONArray
import org.json.JSONObject
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.ZoneId

/**
 * Meal reminders (§6.1, §10.4): quiet, 45 minutes after a meal's time, only if that meal isn't
 * logged, never repeated, at most 3 a day, none from 21:30 to 08:00. The notification has the
 * answer built in: "Ate my usual" and "Skipped" work without opening Rack, "Open" opens the meal.
 *
 * Android's alarm clock fires them, also when Rack is closed. The app sends the meal times and
 * which meals are logged today; answers wait here until Rack takes them over.
 * The same rules are in src/engine/reminder.ts, where they're tested along with the app.
 */
object ReminderRules {
    /** The app's day starts at 04:00, like everywhere in Rack. */
    const val DAY_START_HOUR = 4

    fun minutes(t: String): Int {
        val (h, m) = t.split(":").map { it.trim().toInt() }
        return h * 60 + m
    }

    fun inQuiet(min: Int, from: Int, to: Int): Boolean = if (from <= to) min in from until to else min >= from || min < to

    fun appDay(now: LocalDateTime): LocalDate = if (now.hour < DAY_START_HOUR) now.toLocalDate().minusDays(1) else now.toLocalDate()

    /** The next time this meal's reminder is due: today if still ahead, otherwise tomorrow. */
    fun nextAt(now: LocalDateTime, mealTime: String, delayMin: Int): LocalDateTime {
        val at = now.toLocalDate().atStartOfDay().plusMinutes((minutes(mealTime) + delayMin).toLong())
        return if (at.isAfter(now)) at else at.plusDays(1)
    }

    fun shouldRing(logged: Boolean, quiet: Boolean, sentToday: Int, maxPerDay: Int): Boolean = !logged && !quiet && sentToday < maxPerDay

    fun isWeekend(day: LocalDate) = day.dayOfWeek == DayOfWeek.SATURDAY || day.dayOfWeek == DayOfWeek.SUNDAY
}

data class ReminderMeal(val id: String, val name: String, val time: String, val main: Boolean, val usualWeekday: String, val usualWeekend: String) {
    fun usualOn(day: LocalDate) = if (ReminderRules.isWeekend(day)) usualWeekend else usualWeekday
}

object MealReminders {
    private const val CHANNEL = "meal_reminders"
    private const val ACTION_FIRE = "io.github.dom1911k.rack.REMINDER_FIRE"
    private const val ACTION_ANSWER = "io.github.dom1911k.rack.REMINDER_ANSWER"
    private const val EXTRA_MEAL = "meal"
    private const val EXTRA_DAY = "day"
    private const val EXTRA_ANSWER = "answer"

    private fun prefs(ctx: Context) = ctx.applicationContext.getSharedPreferences("meal_reminders", Context.MODE_PRIVATE)
    private fun obj(ctx: Context, key: String) = prefs(ctx).getString(key, null)?.let { runCatching { JSONObject(it) }.getOrNull() }

    // ---- What the app sends ----

    fun configure(ctx: Context, config: JSONObject) {
        prefs(ctx).edit().putString("config", config.toString()).apply()
        scheduleAll(ctx)
    }

    fun setLogged(ctx: Context, day: String, meals: List<String>) {
        prefs(ctx).edit().putString("logged", JSONObject().put("day", day).put("meals", JSONArray(meals)).toString()).apply()
        // A reminder already showing for a meal that's now logged goes away.
        val nm = NotificationManagerCompat.from(ctx)
        meals.forEach { nm.cancel(notifId(it)) }
    }

    /** Answers tapped in notifications since Rack last looked, oldest first. Cleared once taken. */
    @Synchronized
    fun takeAnswers(ctx: Context): JSONArray {
        val a = prefs(ctx).getString("answers", null)?.let { runCatching { JSONArray(it) }.getOrNull() } ?: JSONArray()
        prefs(ctx).edit().remove("answers").apply()
        return a
    }

    // ---- Scheduling ----

    private fun meals(ctx: Context): List<ReminderMeal> {
        val c = obj(ctx, "config") ?: return emptyList()
        val list = c.optJSONArray("meals") ?: return emptyList()
        return (0 until list.length()).map { i ->
            val m = list.getJSONObject(i)
            ReminderMeal(m.getString("id"), m.optString("name"), m.getString("time"), m.optBoolean("main"), m.optString("usualWeekday"), m.optString("usualWeekend"))
        }
    }

    private fun config(ctx: Context): JSONObject = obj(ctx, "config") ?: JSONObject()
    private fun delay(ctx: Context) = config(ctx).optInt("delayMin", 45)

    /** Sets one alarm per meal with a reminder, and cancels the ones that were switched off. */
    fun scheduleAll(ctx: Context) {
        val list = meals(ctx)
        val before = prefs(ctx).getStringSet("scheduled", emptySet()) ?: emptySet()
        val am = ctx.getSystemService(AlarmManager::class.java)
        for (id in before) if (list.none { it.id == id }) am.cancel(fireIntent(ctx, id))
        list.forEach { schedule(ctx, it) }
        prefs(ctx).edit().putStringSet("scheduled", list.map { it.id }.toSet()).apply()
    }

    private fun schedule(ctx: Context, m: ReminderMeal) {
        val now = LocalDateTime.now()
        val at = ReminderRules.nextAt(now, m.time, delay(ctx)).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli()
        val am = ctx.getSystemService(AlarmManager::class.java)
        val pi = fireIntent(ctx, m.id)
        if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
        else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
    }

    private fun notifId(meal: String) = 4000 + (meal.hashCode() and 0xffff)

    private fun fireIntent(ctx: Context, meal: String): PendingIntent = PendingIntent.getBroadcast(
        ctx, notifId(meal),
        Intent(ctx, ReminderReceiver::class.java).setAction(ACTION_FIRE).putExtra(EXTRA_MEAL, meal),
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )

    // ---- Ringing ----

    fun fire(ctx: Context, mealId: String) {
        val m = meals(ctx).find { it.id == mealId } ?: return
        val c = config(ctx)
        val now = LocalDateTime.now()
        val day = ReminderRules.appDay(now)
        val dayText = day.toString()
        val logged = obj(ctx, "logged")?.let { l -> l.optString("day") == dayText && (0 until (l.optJSONArray("meals")?.length() ?: 0)).any { l.getJSONArray("meals").getString(it) == m.id } } ?: false
        val sent = obj(ctx, "sent")?.takeIf { it.optString("day") == dayText }?.optInt("count") ?: 0
        val quiet = ReminderRules.inQuiet(now.hour * 60 + now.minute, ReminderRules.minutes(c.optString("quietFrom", "21:30")), ReminderRules.minutes(c.optString("quietTo", "08:00")))
        val allowed = NotificationManagerCompat.from(ctx).areNotificationsEnabled()
        if (allowed && ReminderRules.shouldRing(logged, quiet, sent, c.optInt("maxPerDay", 3))) {
            post(ctx, m, dayText, m.usualOn(day))
            prefs(ctx).edit().putString("sent", JSONObject().put("day", dayText).put("count", sent + 1).toString()).apply()
        }
        // Never repeated: the next one is tomorrow's.
        schedule(ctx, m)
    }

    private fun post(ctx: Context, m: ReminderMeal, day: String, usual: String) {
        val nm = ctx.getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(
            NotificationChannel(CHANNEL, "Meal reminders", NotificationManager.IMPORTANCE_DEFAULT).apply {
                description = "A quiet nudge if a meal isn't logged 45 minutes after its time"
                setSound(null, null)
                enableVibration(false)
            },
        )
        val open = PendingIntent.getActivity(
            ctx, notifId(m.id) + 1,
            Intent(Intent.ACTION_VIEW, Uri.parse("rack://add/${Uri.encode(m.id)}"), ctx, MainActivity::class.java)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        val b = NotificationCompat.Builder(ctx, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_rack)
            .setContentTitle("${m.name} isn't logged yet")
            .setContentText(if (usual.isNotEmpty()) "Your usual: $usual" else "Tap to add it, or mark it as skipped.")
            .setContentIntent(open)
            .setAutoCancel(true)
            .setOnlyAlertOnce(true)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
        if (usual.isNotEmpty()) b.addAction(0, "Ate my usual", answerIntent(ctx, m.id, day, "usual", 2))
        b.addAction(0, "Skipped", answerIntent(ctx, m.id, day, "skipped", 3))
        b.addAction(0, "Open", open)
        runCatching { NotificationManagerCompat.from(ctx).notify(notifId(m.id), b.build()) }
    }

    private fun answerIntent(ctx: Context, meal: String, day: String, answer: String, n: Int): PendingIntent = PendingIntent.getBroadcast(
        ctx, notifId(meal) + n,
        Intent(ctx, ReminderReceiver::class.java).setAction(ACTION_ANSWER).putExtra(EXTRA_MEAL, meal).putExtra(EXTRA_DAY, day).putExtra(EXTRA_ANSWER, answer),
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )

    @Synchronized
    fun answer(ctx: Context, meal: String, day: String, answer: String) {
        val list = prefs(ctx).getString("answers", null)?.let { runCatching { JSONArray(it) }.getOrNull() } ?: JSONArray()
        list.put(JSONObject().put("day", day).put("meal", meal).put("answer", answer).put("at", System.currentTimeMillis()))
        prefs(ctx).edit().putString("answers", list.toString()).apply()
        NotificationManagerCompat.from(ctx).cancel(notifId(meal))
        // If Rack is open, it takes the answer over right away.
        RackPlugin.emitReminderAnswer()
    }

    internal fun handle(ctx: Context, intent: Intent) {
        val meal = intent.getStringExtra(EXTRA_MEAL) ?: return
        when (intent.action) {
            ACTION_FIRE -> fire(ctx, meal)
            ACTION_ANSWER -> answer(ctx, meal, intent.getStringExtra(EXTRA_DAY) ?: return, intent.getStringExtra(EXTRA_ANSWER) ?: return)
        }
    }
}

/** The alarm going off, and the buttons in the notification. */
class ReminderReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) = MealReminders.handle(ctx, intent)
}

/** After a restart, an app update, or a change of time or time zone, the reminders are set again. */
class RescheduleReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) = MealReminders.scheduleAll(ctx)
}
