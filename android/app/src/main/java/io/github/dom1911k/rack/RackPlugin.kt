package io.github.dom1911k.rack

import android.Manifest
import android.app.Activity
import android.app.PendingIntent
import android.content.ClipData
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.net.Uri
import android.os.Build
import android.os.SystemClock
import android.provider.DocumentsContract
import android.provider.MediaStore
import android.view.WindowManager
import androidx.activity.result.ActivityResult
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.FileProvider
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import com.google.mlkit.common.MlKitException
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.Text
import java.io.File
import java.lang.ref.WeakReference

/** Rack's own Android parts, for the app (see src/lib/native.ts). */
@CapacitorPlugin(
    name = "Rack",
    permissions = [Permission(strings = [Manifest.permission.POST_NOTIFICATIONS], alias = "notifications")],
)
class RackPlugin : Plugin() {

    private val ctx: Context get() = context

    override fun load() {
        instance = WeakReference(this)
    }

    @PluginMethod
    fun systemDark(call: PluginCall) {
        val night = ctx.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
        call.resolve(JSObject().put("dark", night == Configuration.UI_MODE_NIGHT_YES))
    }

    /** §5.7: the screen stays on during a workout. */
    @PluginMethod
    fun keepAwake(call: PluginCall) {
        val on = call.getBoolean("on") ?: false
        val window = activity?.window ?: return call.resolve()
        activity.runOnUiThread {
            if (on) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            call.resolve()
        }
    }

    // ---- Backups ----

    @PluginMethod
    fun writeBackup(call: PluginCall) = background(call) {
        val text = call.getString("text") ?: throw IllegalArgumentException("No data")
        val kind = call.getString("kind") ?: "daily"
        val day = call.getString("day") ?: throw IllegalArgumentException("No day")
        val name = Backups.write(ctx, kind, day, text, call.getInt("keep") ?: 7)
        JSObject.fromJSONObject(Backups.json(ctx)).put("written", name)
    }

    @PluginMethod
    fun backups(call: PluginCall) = background(call) { JSObject.fromJSONObject(Backups.json(ctx)) }

    @PluginMethod
    fun readFile(call: PluginCall) = background(call) {
        val uri = Uri.parse(call.getString("uri") ?: throw IllegalArgumentException("No file"))
        JSObject().put("text", readText(uri))
    }

    /** The system file picker, starting in Documents/Rack/Backups. Works after a reinstall too. */
    @PluginMethod
    fun pickFile(call: PluginCall) {
        val i = Intent(Intent.ACTION_OPEN_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType("*/*")
            .putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("application/json", "application/octet-stream", "text/plain"))
            .putExtra(
                DocumentsContract.EXTRA_INITIAL_URI,
                DocumentsContract.buildDocumentUri("com.android.externalstorage.documents", "primary:" + Backups.FOLDER.trimEnd('/')),
            )
        startActivityForResult(call, i, "filePicked")
    }

    @ActivityCallback
    private fun filePicked(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        val uri = result.data?.data ?: return call.resolve(JSObject().put("cancelled", true))
        background(call) { JSObject().put("text", readText(uri)).put("name", uri.lastPathSegment ?: "") }
    }

    private fun readText(uri: Uri): String {
        val cr = ctx.contentResolver
        val bytes = cr.openInputStream(uri)?.use { it.readBytes() } ?: throw Exception("The file couldn't be opened")
        if (bytes.size > 200 * 1024 * 1024) throw Exception("The file is too big to be a Rack backup")
        return String(bytes)
    }

    /** The share menu (Drive, mail, …) with a backup file. Android tells us what was chosen. */
    @PluginMethod
    fun shareBackup(call: PluginCall) = background(call) {
        val name = call.getString("name") ?: "rack-backup.json"
        val text = call.getString("text") ?: throw IllegalArgumentException("No data")
        val dir = File(ctx.cacheDir, "exports").apply { mkdirs(); listFiles()?.forEach { it.delete() } }
        val file = File(dir, name).apply { writeText(text) }
        val uri = FileProvider.getUriForFile(ctx, "${ctx.packageName}.fileprovider", file)
        val send = Intent(Intent.ACTION_SEND)
            .setType("application/json")
            .putExtra(Intent.EXTRA_STREAM, uri)
            .putExtra(Intent.EXTRA_SUBJECT, "Rack backup ${name.removePrefix("rack-").removeSuffix(".json")}")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        send.clipData = ClipData.newRawUri(name, uri)
        val chosen = PendingIntent.getBroadcast(
            ctx, 0, Intent(ctx, ShareChosenReceiver::class.java),
            PendingIntent.FLAG_MUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        val chooser = Intent.createChooser(send, "Send backup", chosen.intentSender)
        activity.runOnUiThread { activity.startActivity(chooser) }
        JSObject()
    }

    // ---- Rest timer ----

    @PluginMethod
    fun notificationsAllowed(call: PluginCall) {
        call.resolve(JSObject().put("allowed", NotificationManagerCompat.from(ctx).areNotificationsEnabled()))
    }

    @PluginMethod
    fun askNotifications(call: PluginCall) {
        if (Build.VERSION.SDK_INT < 33 || getPermissionState("notifications") == PermissionState.GRANTED) {
            return notificationsAllowed(call)
        }
        requestPermissionForAlias("notifications", call, "notificationsAnswered")
    }

    @PermissionCallback
    private fun notificationsAnswered(call: PluginCall) = notificationsAllowed(call)

    @PluginMethod
    fun startTimer(call: PluginCall) {
        RestTimerService.start(ctx, call.getInt("seconds") ?: 120, call.getString("title") ?: "Rest", call.getString("text") ?: "")
        call.resolve(JSObject.fromJSONObject(RestTimerStore.json(ctx)))
    }

    @PluginMethod
    fun extendTimer(call: PluginCall) {
        RestTimerService.extend(ctx, call.getInt("seconds") ?: 30)
        call.resolve(JSObject.fromJSONObject(RestTimerStore.json(ctx)))
    }

    @PluginMethod
    fun skipTimer(call: PluginCall) {
        RestTimerService.skip(ctx)
        call.resolve(JSObject.fromJSONObject(RestTimerStore.json(ctx)))
    }

    @PluginMethod
    fun timer(call: PluginCall) = call.resolve(JSObject.fromJSONObject(RestTimerStore.json(ctx)))

    // ---- Barcode scanner ----

    @PluginMethod
    fun scannerReady(call: PluginCall) {
        try {
            ScannerModules.ready(ctx) { barcode, text -> call.resolve(JSObject().put("barcode", barcode).put("text", text)) }
        } catch (e: Exception) {
            call.reject(e.message ?: "Play services didn't answer")
        }
    }

    @PluginMethod
    fun prepareScanner(call: PluginCall) {
        try {
            ScannerModules.fetch(ctx)
            call.resolve(JSObject().put("started", true))
        } catch (e: Exception) {
            call.reject(e.message ?: "Play services didn't answer")
        }
    }

    @PluginMethod
    fun scanBarcode(call: PluginCall) {
        val t0 = SystemClock.elapsedRealtime()
        GmsBarcodeScanning.getClient(activity, barcodeOptions()).startScan()
            .addOnSuccessListener { b ->
                call.resolve(
                    JSObject().put("value", b.rawValue ?: "").put("format", barcodeFormatName(b.format)).put("ms", SystemClock.elapsedRealtime() - t0),
                )
            }
            .addOnCanceledListener { call.resolve(JSObject().put("cancelled", true)) }
            .addOnFailureListener { e -> call.reject(friendly(e)) }
    }

    /** A barcode from the app icon's "Scan" (see ShortcutScan). Waits while the camera is open. */
    @PluginMethod
    fun takeShortcutScan(call: PluginCall) = ShortcutScan.take(call)

    // ---- Meal reminders (§6.1) ----

    @PluginMethod
    fun setReminders(call: PluginCall) = background(call) {
        MealReminders.configure(ctx, call.data)
        JSObject()
    }

    @PluginMethod
    fun setLogged(call: PluginCall) = background(call) {
        val meals = call.getArray("meals")?.toList<String>() ?: emptyList()
        MealReminders.setLogged(ctx, call.getString("day") ?: "", meals)
        JSObject()
    }

    @PluginMethod
    fun takeReminderAnswers(call: PluginCall) = background(call) { JSObject().put("answers", MealReminders.takeAnswers(ctx)) }

    private fun friendly(e: Exception): String =
        if (e is MlKitException && e.errorCode == MlKitException.UNAVAILABLE) {
            "Google Play services is still fetching this part. Wait a minute on Wi-Fi"
        } else {
            e.message ?: e.javaClass.simpleName
        }

    // ---- Nutrition label ----

    /** Takes a photo with the camera app, then reads its text on the phone. The photo is deleted afterwards. */
    @PluginMethod
    fun readLabel(call: PluginCall) {
        val file = labelFile().also { it.parentFile?.mkdirs(); it.delete() }
        val uri = FileProvider.getUriForFile(ctx, "${ctx.packageName}.fileprovider", file)
        val i = Intent(MediaStore.ACTION_IMAGE_CAPTURE)
            .putExtra(MediaStore.EXTRA_OUTPUT, uri)
            .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION)
        i.clipData = ClipData.newRawUri("label", uri)
        try {
            startActivityForResult(call, i, "labelPhotoTaken")
        } catch (e: Exception) {
            call.reject("No camera app answered")
        }
    }

    private fun labelFile() = File(ctx.cacheDir, "label/label.jpg")

    @ActivityCallback
    private fun labelPhotoTaken(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        val file = labelFile()
        if (result.resultCode != Activity.RESULT_OK || !file.exists() || file.length() == 0L) {
            file.delete()
            return call.resolve(JSObject().put("cancelled", true))
        }
        Thread {
            try {
                val image = InputImage.fromFilePath(ctx, Uri.fromFile(file))
                val t0 = SystemClock.elapsedRealtime()
                ScannerModules.recognizer().process(image)
                    .addOnSuccessListener { text ->
                        val ms = SystemClock.elapsedRealtime() - t0
                        file.delete()
                        call.resolve(JSObject().put("lines", linesJson(text)).put("width", image.width).put("height", image.height).put("ms", ms))
                    }
                    .addOnFailureListener { e ->
                        file.delete()
                        call.reject(friendly(e))
                    }
            } catch (e: Exception) {
                file.delete()
                call.reject("The photo couldn't be read: ${e.message}")
            }
        }.start()
    }

    private fun linesJson(text: Text): JSArray {
        val out = JSArray()
        fun box(r: android.graphics.Rect?) = JSArray().apply { listOf(r?.left ?: 0, r?.top ?: 0, r?.right ?: 0, r?.bottom ?: 0).forEach { put(it) } }
        for (block in text.textBlocks) for (line in block.lines) {
            val els = JSArray()
            for (e in line.elements) els.put(JSObject().put("text", e.text).put("box", box(e.boundingBox)))
            out.put(JSObject().put("text", line.text).put("box", box(line.boundingBox)).put("elements", els))
        }
        return out
    }

    // ---- Open Food Facts (§6.4) ----

    /**
     * A GET with Rack's own User-Agent, which Open Food Facts asks for (a WebView can't set it).
     * Only to Open Food Facts: nothing else needs the internet except updates.
     */
    @PluginMethod
    fun httpGet(call: PluginCall) = background(call) {
        val url = java.net.URL(call.getString("url") ?: throw IllegalArgumentException("No address"))
        if (url.protocol != "https" || !(url.host == "openfoodfacts.org" || url.host.endsWith(".openfoodfacts.org"))) {
            throw IllegalArgumentException("Only Open Food Facts")
        }
        val version = ctx.packageManager.getPackageInfo(ctx.packageName, 0).versionName ?: "dev"
        val c = url.openConnection() as java.net.HttpURLConnection
        c.connectTimeout = 8000
        c.readTimeout = 12000
        c.setRequestProperty("User-Agent", "Rack/$version (Android; +https://github.com/dom1911k/workoutapp)")
        c.setRequestProperty("Accept", "application/json")
        try {
            val status = c.responseCode
            val body = (if (status in 200..299) c.inputStream else c.errorStream)?.bufferedReader()?.use { it.readText() } ?: ""
            JSObject().put("status", status).put("text", body)
        } finally {
            c.disconnect()
        }
    }

    // ---- Helpers ----

    private fun background(call: PluginCall, work: () -> JSObject) {
        Thread {
            try {
                call.resolve(work())
            } catch (e: Exception) {
                call.reject(e.message ?: e.javaClass.simpleName)
            }
        }.start()
    }

    companion object {
        private var instance: WeakReference<RackPlugin>? = null

        /** Tells the app the timer changed (started, +30 s, skipped, rang), if it's running. */
        fun emitTimer(ctx: Context) {
            val p = instance?.get() ?: return
            p.notifyListeners("timer", JSObject.fromJSONObject(RestTimerStore.json(ctx)), true)
        }

        /** "Ate my usual" or "Skipped" was tapped in a notification while Rack is open. */
        fun emitReminderAnswer() {
            val p = instance?.get() ?: return
            p.notifyListeners("reminderAnswer", JSObject(), false)
        }
    }
}
