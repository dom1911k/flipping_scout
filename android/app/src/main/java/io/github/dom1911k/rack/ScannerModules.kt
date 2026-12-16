package io.github.dom1911k.rack

import android.content.Context
import com.google.android.gms.common.moduleinstall.ModuleInstall
import com.google.android.gms.common.moduleinstall.ModuleInstallRequest
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions

/**
 * The barcode scanner and text recognition are parts of Google Play services that Play fetches
 * on demand. The manifest asks for them at install time; this makes sure, at every app start.
 */
object ScannerModules {
    fun scanner(ctx: Context) = GmsBarcodeScanning.getClient(ctx)
    fun recognizer() = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)

    /** Calls back with (barcode ready, text ready). */
    fun ready(ctx: Context, cb: (Boolean, Boolean) -> Unit) {
        val client = ModuleInstall.getClient(ctx)
        client.areModulesAvailable(scanner(ctx)).addOnCompleteListener { a ->
            val barcode = a.isSuccessful && a.result.areModulesAvailable()
            client.areModulesAvailable(recognizer()).addOnCompleteListener { b ->
                cb(barcode, b.isSuccessful && b.result.areModulesAvailable())
            }
        }
    }

    fun fetch(ctx: Context) {
        val req = ModuleInstallRequest.newBuilder().addApi(scanner(ctx)).addApi(recognizer()).build()
        ModuleInstall.getClient(ctx).installModules(req)
    }

    fun fetchIfMissing(ctx: Context) {
        try {
            ready(ctx) { barcode, text -> if (!barcode || !text) runCatching { fetch(ctx) } }
        } catch (_: Exception) {
        }
    }
}
