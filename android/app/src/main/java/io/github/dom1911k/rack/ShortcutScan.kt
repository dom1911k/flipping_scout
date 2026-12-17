package io.github.dom1911k.rack

import android.app.Activity
import android.os.SystemClock
import com.getcapacitor.JSObject
import com.getcapacitor.PluginCall
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning

/** "EAN_13", "UPC_A", … */
internal fun barcodeFormatName(f: Int) = when (f) {
    Barcode.FORMAT_EAN_13 -> "EAN_13"
    Barcode.FORMAT_EAN_8 -> "EAN_8"
    Barcode.FORMAT_UPC_A -> "UPC_A"
    Barcode.FORMAT_UPC_E -> "UPC_E"
    else -> "OTHER"
}

internal fun barcodeOptions() = GmsBarcodeScannerOptions.Builder()
    .setBarcodeFormats(Barcode.FORMAT_EAN_13, Barcode.FORMAT_EAN_8, Barcode.FORMAT_UPC_A, Barcode.FORMAT_UPC_E)
    .enableAutoZoom()
    .build()

/**
 * §6.2 the app icon's "Scan": the camera opens straight away, before Rack's screen has loaded,
 * so there's no screen in between. The barcode waits here until the app asks for it.
 */
object ShortcutScan {
    private var running = false
    private var result: JSObject? = null
    private var waiting: PluginCall? = null

    fun start(activity: Activity) {
        synchronized(this) {
            if (running) return
            running = true
            result = null
        }
        val t0 = SystemClock.elapsedRealtime()
        GmsBarcodeScanning.getClient(activity, barcodeOptions()).startScan()
            .addOnSuccessListener { b -> finish(JSObject().put("value", b.rawValue ?: "").put("format", barcodeFormatName(b.format)).put("ms", SystemClock.elapsedRealtime() - t0)) }
            .addOnCanceledListener { finish(JSObject().put("cancelled", true)) }
            .addOnFailureListener { finish(JSObject().put("cancelled", true)) }
    }

    @Synchronized
    private fun finish(r: JSObject) {
        running = false
        val w = waiting
        waiting = null
        if (w != null) w.resolve(r) else result = r
    }

    /** The scanned barcode, or waits for it while the camera is still open, or nothing. */
    @Synchronized
    fun take(call: PluginCall) {
        val r = result
        when {
            r != null -> {
                result = null
                call.resolve(r)
            }
            running -> {
                waiting?.resolve(JSObject().put("cancelled", true))
                waiting = call
            }
            else -> call.resolve(JSObject())
        }
    }
}
