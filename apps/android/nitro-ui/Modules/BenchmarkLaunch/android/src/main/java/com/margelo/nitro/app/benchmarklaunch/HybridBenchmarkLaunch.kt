package com.margelo.nitro.app.benchmarklaunch

import com.margelo.nitro.renderer.AndroidHost

class HybridBenchmarkLaunch : HybridBenchmarkLaunchSpec() {
  override fun scenario(): String {
    val uri = AndroidHost.activity.intent.data
    return if (uri?.scheme == "bench") uri.host ?: "list" else "list"
  }

  companion object : HybridBenchmarkLaunchSpec.Companion {
    override fun constructor() = HybridBenchmarkLaunch()
  }
}
