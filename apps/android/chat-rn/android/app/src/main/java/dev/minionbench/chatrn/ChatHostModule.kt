package dev.minionbench.chatrn

import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import java.util.concurrent.Executors

class ChatHostModule(context: ReactApplicationContext) : NativeChatHostSpec(context) {
  private val executor = Executors.newSingleThreadExecutor()

  override fun getTypedExportedConstants(): Map<String, Any> =
      mapOf("isSilent" to BuildConfig.IS_SILENT)

  override fun readAsset(path: String, promise: Promise) {
    executor.execute {
      try {
        promise.resolve(
            reactApplicationContext.assets.open(path).bufferedReader().use { it.readText() })
      } catch (error: Exception) {
        promise.reject("asset", error)
      }
    }
  }

  override fun setNavigationBar(isHidden: Boolean, isDark: Boolean) {
    val activity = reactApplicationContext.currentActivity ?: return

    activity.runOnUiThread {
      val controller = WindowCompat.getInsetsController(activity.window, activity.window.decorView)

      controller.isAppearanceLightNavigationBars = !isDark
      controller.systemBarsBehavior =
          WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE

      if (isHidden) controller.hide(WindowInsetsCompat.Type.navigationBars())
      else controller.show(WindowInsetsCompat.Type.navigationBars())
    }
  }

  override fun invalidate() {
    executor.shutdown()
    super.invalidate()
  }
}
