package com.margelo.nitro.app.chatkit

import android.view.TextureView
import com.margelo.nitro.renderer.AndroidHost
import com.margelo.nitro.renderer.NativeView
import com.margelo.nitro.renderer.ViewOperations
import com.margelo.nitro.renderer.ViewState

class HybridVideoSurface private constructor(
  private val texture: TextureView,
  override val nativeState: ViewState,
) : HybridVideoSurfaceSpec(), NativeView, ViewOperations by nativeState {
  init {
    nativeState.bind(this)
    // the poster below shows until the first frame is drawn
    texture.isOpaque = false
  }

  override fun attach(player: HybridMediaPlayerSpec) {
    (player as HybridMediaPlayer).player.setVideoTextureView(texture)
  }

  companion object : HybridVideoSurfaceSpec.Companion {
    override fun constructor(): HybridVideoSurface {
      val texture = TextureView(AndroidHost.context)
      return HybridVideoSurface(texture, ViewState(texture))
    }
  }
}
