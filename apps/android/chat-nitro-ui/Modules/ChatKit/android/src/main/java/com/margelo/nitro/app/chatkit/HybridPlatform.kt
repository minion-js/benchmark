package com.margelo.nitro.app.chatkit

import android.annotation.SuppressLint
import android.content.ClipData
import android.content.ClipboardManager
import android.graphics.drawable.ColorDrawable
import android.graphics.drawable.LayerDrawable
import android.graphics.drawable.StateListDrawable
import android.os.Build
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.ViewGroup
import android.view.animation.PathInterpolator
import android.view.inputmethod.BaseInputConnection
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.core.widget.TextViewCompat
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import com.margelo.nitro.core.Promise
import com.margelo.nitro.core.createMainHandler
import com.margelo.nitro.renderer.AndroidHost
import com.margelo.nitro.renderer.HybridTextInputSpec
import com.margelo.nitro.renderer.HybridViewSpec
import com.margelo.nitro.renderer.ViewState
import kotlin.math.roundToInt

class HybridPlatform : HybridPlatformSpec() {
  private val handler = createMainHandler()

  override fun readAsset(path: String): Promise<String> {
    val assets = AndroidHost.context.applicationContext.assets
    return Promise.async { assets.open(path).bufferedReader().use { it.readText() } }
  }

  override fun copyText(text: String) {
    val clipboard = AndroidHost.activity.getSystemService(ClipboardManager::class.java)
    clipboard.setPrimaryClip(ClipData.newPlainText(null, text))
  }

  override fun setBars(isDark: Boolean, isHidden: Boolean) {
    val window = AndroidHost.activity.window
    val controller = WindowCompat.getInsetsController(window, window.decorView)
    val bars = WindowInsetsCompat.Type.systemBars()
    controller.isAppearanceLightStatusBars = !isDark
    controller.isAppearanceLightNavigationBars = !isDark
    controller.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) window.isNavigationBarContrastEnforced = false
    if (isHidden) controller.hide(bars) else controller.show(bars)
  }

  override fun isAttached(view: HybridViewSpec) = ViewState.of(view).view.isAttachedToWindow

  // a pressed state from a gesture recognizer would keep the list from scrolling
  @SuppressLint("ClickableViewAccessibility")
  override fun setPressedColor(view: HybridViewSpec, color: Double) {
    val target = ViewState.of(view).view
    val background = (target.background as? LayerDrawable)?.getDrawable(0) ?: target.background
    val pressed = StateListDrawable()
    pressed.addState(
      intArrayOf(android.R.attr.state_pressed),
      ColorDrawable(ViewState.colorToArgb(color)),
    )
    target.background = LayerDrawable(arrayOf(background, pressed))

    val press = Runnable { target.isPressed = true }
    target.setOnTouchListener { _, event ->
      when (event.actionMasked) {
        MotionEvent.ACTION_DOWN ->
          target.postDelayed(press, ViewConfiguration.getTapTimeout().toLong())
        MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
          target.removeCallbacks(press)
          target.isPressed = false
        }
      }
      false
    }
  }

  override fun styleInput(
    input: HybridTextInputSpec,
    color: Double,
    hintColor: Double,
    cursorColor: Double,
  ) {
    val editor = editorOf(input)
    editor.textSize = FONT_SIZE
    TextViewCompat.setLineHeight(editor, (LINE_HEIGHT * densityOf(editor)).roundToInt())
    editor.setTextColor(ViewState.colorToArgb(color))
    editor.setHintTextColor(ViewState.colorToArgb(hintColor))
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      editor.textCursorDrawable?.mutate()?.setTint(ViewState.colorToArgb(cursorColor))
    }
    ViewState.of(input).invalidateLayout()
  }

  override fun clearInput(input: HybridTextInputSpec) {
    val editor = editorOf(input)
    // NitroUI keeps the text while the keyboard still composes a word
    BaseInputConnection.removeComposingSpans(editor.text)
    input.setText("")
    editor.context.getSystemService(InputMethodManager::class.java).restartInput(editor)
  }

  override fun getEndDistance(container: HybridViewSpec): Double {
    val list = listOf(container)
    val manager = list.layoutManager as LinearLayoutManager
    val last = manager.findViewByPosition(manager.itemCount - 1) ?: return Double.POSITIVE_INFINITY
    return (last.bottom + list.paddingBottom - list.height) / densityOf(list).toDouble()
  }

  // NitroUI applies rows and sizes in a message of the main thread, so these two wait behind it
  override fun scrollListBy(container: HybridViewSpec, distance: Double) {
    handler.post {
      val list = listOf(container)
      list.scrollBy(0, (distance * densityOf(list)).roundToInt())
    }
  }

  override fun scrollListToEnd(container: HybridViewSpec, duration: Double) {
    handler.post {
      val list = listOf(container)
      var distance = 0
      val counter = object : RecyclerView.OnScrollListener() {
        override fun onScrolled(recyclerView: RecyclerView, dx: Int, dy: Int) {
          distance += dy
        }
      }
      list.stopScroll()
      list.addOnScrollListener(counter)
      list.scrollBy(0, list.height * MAX_PAGES)
      list.removeOnScrollListener(counter)

      // the way was only measured, now it is animated
      if (duration > 0 && distance > 0) {
        list.scrollBy(0, -distance)
        list.smoothScrollBy(0, distance, EASING, duration.toInt())
      }
    }
  }

  private fun editorOf(input: HybridTextInputSpec) = ViewState.of(input).view as EditText

  private fun densityOf(view: View) = view.resources.displayMetrics.density

  private fun listOf(container: HybridViewSpec): RecyclerView {
    val list = (ViewState.of(container).view as ViewGroup).getChildAt(0) as ViewGroup
    return list.getChildAt(0) as RecyclerView
  }

  companion object : HybridPlatformSpec.Companion {
    private const val FONT_SIZE = 16f
    private const val LINE_HEIGHT = 22
    private const val MAX_PAGES = 10
    private val EASING = PathInterpolator(0.2f, 0f, 0f, 1f)

    override fun constructor() = HybridPlatform()
  }
}
