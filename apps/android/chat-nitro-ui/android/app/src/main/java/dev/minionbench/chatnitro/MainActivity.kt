package dev.minionbench.chatnitro

import android.content.Context
import android.content.res.Configuration
import com.margelo.nitroui.runtime.NitroActivity

class MainActivity : NitroActivity() {
  // the text sizes of the app are fixed, NitroUI has no switch for it
  override fun attachBaseContext(base: Context) {
    val configuration = Configuration(base.resources.configuration)
    configuration.fontScale = 1f
    super.attachBaseContext(base.createConfigurationContext(configuration))
  }
}
