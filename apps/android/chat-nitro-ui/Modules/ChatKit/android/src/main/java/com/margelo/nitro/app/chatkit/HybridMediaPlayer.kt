package com.margelo.nitro.app.chatkit

import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.callOnUI
import com.margelo.nitro.renderer.AndroidHost

class HybridMediaPlayer private constructor(internal val player: ExoPlayer) : HybridMediaPlayerSpec() {
  private var onEnded: Callback<() -> Unit>? = null

  init {
    player.addListener(object : Player.Listener {
      override fun onPlaybackStateChanged(state: Int) {
        if (state == Player.STATE_ENDED) onEnded?.callOnUI()
      }
    })
  }

  override val position get() = player.currentPosition / 1000.0

  override val playWhenReady get() = player.playWhenReady

  override var volume
    get() = player.volume.toDouble()
    set(value) {
      player.volume = value.toFloat()
    }

  override fun play() = player.play()

  override fun pause() = player.pause()

  override fun seekTo(seconds: Double) = player.seekTo((seconds * 1000).toLong())

  override fun setOnEnded(callback: Callback<() -> Unit>?) {
    onEnded = callback
  }

  override fun release() {
    onEnded = null
    player.release()
  }

  companion object : HybridMediaPlayerSpec.Companion {
    override fun constructor(url: String, isLooping: Boolean, volume: Double): HybridMediaPlayer {
      val player = ExoPlayer.Builder(AndroidHost.context.applicationContext).build()
      player.volume = volume.toFloat()
      player.repeatMode = if (isLooping) Player.REPEAT_MODE_ONE else Player.REPEAT_MODE_OFF
      player.setMediaItem(MediaItem.fromUri(url))
      player.prepare()
      return HybridMediaPlayer(player)
    }
  }
}
