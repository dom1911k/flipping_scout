package io.github.dom1911k.rack

import android.content.Intent
import android.content.pm.ActivityInfo
import android.os.Bundle
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(RackPlugin::class.java)
        registerPlugin(UpdaterPlugin::class.java)
        requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
        super.onCreate(savedInstanceState)
        // The scanner and text recognition come from Play services: fetch them now, not at the first scan.
        ScannerModules.fetchIfMissing(this)
        // Not when Android rebuilds the screen, or Rack is reopened from the recent apps.
        if (savedInstanceState == null && intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY == 0) scanIfAsked(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        scanIfAsked(intent)
    }

    /** The app icon's "Scan" opens the camera before anything else (§6.2). */
    private fun scanIfAsked(i: Intent?) {
        if (i?.data?.toString() == SCAN_LINK) ShortcutScan.start(this)
    }

    override fun onStart() {
        super.onStart()
        visible = true
    }

    override fun onStop() {
        visible = false
        super.onStop()
    }

    companion object {
        const val SCAN_LINK = "rack://scan"

        /** Rack is on screen (for the rest timer's report). */
        @Volatile var visible = false
    }
}
