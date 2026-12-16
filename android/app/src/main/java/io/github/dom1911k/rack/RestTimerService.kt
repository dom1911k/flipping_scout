package io.github.dom1911k.rack

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaPlayer
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.VibrationAttributes
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat

/**
 * The rest timer (§5.7): a foreground service that keeps counting with the screen off and the
 * app in the background. At the end it vibrates and plays a short chime that only lowers other
 * audio for a moment. The notification shows the countdown with +30 s and Skip.
 *
 * Two things wake it at the end, whichever comes first: a timer inside the service (the CPU is
 * kept awake until then) and an exact alarm, in case Android pauses the first one.
 */
class RestTimerService : Service() {

    private val handler = Handler(Looper.getMainLooper())
    private var wakeLock: PowerManager.WakeLock? = null
    private var player: MediaPlayer? = null
    private var focus: AudioFocusRequest? = null
    private val ringCheck = Runnable { ringIfDue() }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        // Android needs the notification within seconds of being started, whatever happens next.
        val before = RestTimerStore.read(this)
        try {
            ServiceCompat.startForeground(
                this, NOTIF_ID, ongoing(before),
                if (Build.VERSION.SDK_INT >= 34) ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE else 0,
            )
        } catch (_: Exception) {
        }
        val now = System.currentTimeMillis()
        when (intent?.action) {
            ACTION_EXTEND -> RestTimerStore.write(this, before.extend(intent.getIntExtra(EXTRA_SECONDS, 30), now))
            ACTION_SKIP -> RestTimerStore.write(this, before.stop())
            ACTION_RING -> {
                ringIfDue()
                return START_NOT_STICKY
            }
        }
        val t = RestTimerStore.read(this)
        RackPlugin.emitTimer(this)
        if (!t.running) {
            finish(0)
            return START_NOT_STICKY
        }
        if (t.dueAt(now)) {
            ringIfDue()
            return START_NOT_STICKY
        }
        getSystemService(NotificationManager::class.java).notify(NOTIF_ID, ongoing(t))
        schedule(t, now)
        return START_NOT_STICKY
    }

    private fun schedule(t: RestTimer, now: Long) {
        val left = t.endAt - now
        wakeLock?.let { if (it.isHeld) it.release() }
        wakeLock = getSystemService(PowerManager::class.java)
            .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Rack:rest")
            .apply { acquire(left + 30_000) }
        handler.removeCallbacks(ringCheck)
        handler.postDelayed(ringCheck, maxOf(0L, left))
        val am = getSystemService(AlarmManager::class.java)
        try {
            if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t.endAt, ringIntent())
            } else {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t.endAt, ringIntent())
            }
        } catch (_: SecurityException) {
        }
    }

    private fun ringIfDue() {
        val t = RestTimerStore.read(this)
        val now = System.currentTimeMillis()
        if (!t.running) return
        if (!t.dueAt(now)) {
            handler.postDelayed(ringCheck, t.endAt - now) // woke a little early
            return
        }
        RestTimerStore.write(this, t.stop())
        val screenOn = getSystemService(PowerManager::class.java).isInteractive
        val vibrated = vibrate()
        val sound = chime()
        RestTimerStore.saveRing(this, RingReport(t.endAt, now, screenOn, MainActivity.visible, t.seconds, vibrated, sound))
        RackPlugin.emitTimer(this)
        try {
            getSystemService(NotificationManager::class.java).notify(
                DONE_ID,
                NotificationCompat.Builder(this, ensureChannels(CHANNEL_DONE))
                    .setSmallIcon(R.drawable.ic_stat_rack)
                    .setContentTitle("Rest over")
                    .setContentText(t.text.ifEmpty { "Time for the next set." })
                    .setContentIntent(openApp())
                    .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                    .setAutoCancel(true)
                    .setSilent(true) // the chime and vibration already happened
                    .setTimeoutAfter(90_000)
                    .build(),
            )
        } catch (_: Exception) {
        }
        finish(2_500) // let the chime ring out
    }

    private fun vibrate(): Boolean = try {
        val v = if (Build.VERSION.SDK_INT >= 31) getSystemService(VibratorManager::class.java).defaultVibrator else @Suppress("DEPRECATION") getSystemService(Vibrator::class.java)
        if (!v.hasVibrator()) {
            false
        } else {
            val effect = VibrationEffect.createWaveform(longArrayOf(0, 350, 160, 350, 160, 550), -1)
            if (Build.VERSION.SDK_INT >= 33) {
                v.vibrate(effect, VibrationAttributes.createForUsage(VibrationAttributes.USAGE_ALARM))
            } else {
                @Suppress("DEPRECATION")
                v.vibrate(effect, AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build())
            }
            true
        }
    } catch (_: Exception) {
        false
    }

    /** The chime, like the Clock app's timer: at alarm volume, lowering music for a moment instead of stopping it. */
    private fun chime(): Boolean = try {
        val am = getSystemService(AudioManager::class.java)
        if (am.getStreamVolume(AudioManager.STREAM_ALARM) == 0) {
            false
        } else {
            val attrs = AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build()
            val req = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK).setAudioAttributes(attrs).build()
            focus = req
            am.requestAudioFocus(req)
            player?.release()
            player = MediaPlayer.create(this, R.raw.chime, attrs, am.generateAudioSessionId())?.apply {
                setOnCompletionListener { releaseAudio() }
                start()
            }
            if (player == null) releaseAudio()
            player != null
        }
    } catch (_: Exception) {
        releaseAudio()
        false
    }

    private fun releaseAudio() {
        focus?.let { getSystemService(AudioManager::class.java).abandonAudioFocusRequest(it) }
        focus = null
        player?.release()
        player = null
    }

    private fun finish(afterMs: Long) {
        handler.removeCallbacks(ringCheck)
        runCatching { getSystemService(AlarmManager::class.java).cancel(ringIntent()) }
        handler.postDelayed({
            if (RestTimerStore.read(this).running) return@postDelayed // a new timer started meanwhile
            ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
            releaseAudio()
            wakeLock?.let { if (it.isHeld) it.release() }
            wakeLock = null
            stopSelf()
        }, afterMs)
    }

    private fun ongoing(t: RestTimer) = NotificationCompat.Builder(this, ensureChannels(CHANNEL_TIMER))
        .setSmallIcon(R.drawable.ic_stat_rack)
        .setContentTitle(t.title.ifEmpty { "Rest" })
        .setContentText(t.text)
        .setWhen(t.endAt)
        .setShowWhen(true)
        .setUsesChronometer(true)
        .setChronometerCountDown(true)
        .setOngoing(true)
        .setSilent(true)
        .setOnlyAlertOnce(true)
        .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
        .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
        .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
        .setContentIntent(openApp())
        .addAction(0, "+30 s", action(ACTION_EXTEND, 1))
        .addAction(0, "Skip", action(ACTION_SKIP, 2))
        .build()

    private fun action(what: String, code: Int): PendingIntent = PendingIntent.getForegroundService(
        this, code, Intent(this, RestTimerService::class.java).setAction(what).putExtra(EXTRA_SECONDS, 30),
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )

    private fun ringIntent(): PendingIntent = PendingIntent.getForegroundService(
        this, 3, Intent(this, RestTimerService::class.java).setAction(ACTION_RING),
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )

    private fun openApp(): PendingIntent = PendingIntent.getActivity(
        this, 4,
        Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP),
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )

    private fun ensureChannels(id: String): String {
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(CHANNEL_TIMER, "Rest timer", NotificationManager.IMPORTANCE_LOW))
        nm.createNotificationChannel(NotificationChannel(CHANNEL_DONE, "Rest over", NotificationManager.IMPORTANCE_DEFAULT).apply { setSound(null, null) })
        return id
    }

    override fun onDestroy() {
        handler.removeCallbacksAndMessages(null)
        releaseAudio()
        wakeLock?.let { if (it.isHeld) it.release() }
        super.onDestroy()
    }

    companion object {
        private const val ACTION_UPDATE = "update"
        private const val ACTION_EXTEND = "extend"
        private const val ACTION_SKIP = "skip"
        private const val ACTION_RING = "ring"
        private const val EXTRA_SECONDS = "seconds"
        private const val CHANNEL_TIMER = "rest_timer"
        private const val CHANNEL_DONE = "rest_over"
        private const val NOTIF_ID = 51
        private const val DONE_ID = 52

        fun start(ctx: Context, seconds: Int, title: String, text: String) {
            RestTimerStore.write(ctx, RestTimer.start(seconds, title, text, System.currentTimeMillis()))
            ctx.getSystemService(NotificationManager::class.java).cancel(DONE_ID)
            ContextCompat.startForegroundService(ctx, Intent(ctx, RestTimerService::class.java).setAction(ACTION_UPDATE))
        }

        fun extend(ctx: Context, seconds: Int) {
            RestTimerStore.write(ctx, RestTimerStore.read(ctx).extend(seconds, System.currentTimeMillis()))
            ContextCompat.startForegroundService(ctx, Intent(ctx, RestTimerService::class.java).setAction(ACTION_UPDATE))
        }

        fun skip(ctx: Context) {
            RestTimerStore.write(ctx, RestTimerStore.read(ctx).stop())
            ContextCompat.startForegroundService(ctx, Intent(ctx, RestTimerService::class.java).setAction(ACTION_UPDATE))
        }
    }
}
