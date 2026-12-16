package io.github.dom1911k.rack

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
        /** Rack is on screen (for the rest timer's report). */
        @Volatile var visible = false
    }
}
