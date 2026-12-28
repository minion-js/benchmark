package dev.minionbench.flutterbench

import android.content.Intent
import dev.minionbench.album.AlbumStore
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    private val store by lazy { AlbumStore(this) }
    private var selection: MethodChannel.Result? = null

    override fun getInitialRoute(): String = "/" + (intent?.data?.host ?: "album")

    override fun configureFlutterEngine(engine: FlutterEngine) {
        super.configureFlutterEngine(engine)
        MethodChannel(engine.dartExecutor.binaryMessenger, "dev.minionbench.album")
            .setMethodCallHandler { call, result ->
                when (call.method) {
                    "page" -> AlbumStore.reply(store.page(call.arguments as Int), result::success) {
                        result.error("album", it.message, null)
                    }
                    "local" -> AlbumStore.reply(store.local(), result::success) {
                        result.error("album", it.message, null)
                    }
                    "pick" -> {
                        if (selection != null) {
                            result.error("album", "Fotoğraf seçici açık", null)
                        } else {
                            selection = result
                            try {
                                startActivityForResult(AlbumStore.picker(), AlbumStore.PICK_REQUEST)
                            } catch (error: Exception) {
                                selection = null
                                result.error("album", error.message, null)
                            }
                        }
                    }
                    else -> result.notImplemented()
                }
            }
    }

    override fun onActivityResult(request: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(request, resultCode, data)
        if (request != AlbumStore.PICK_REQUEST) return
        val result = selection ?: return
        selection = null
        AlbumStore.reply(if (resultCode == RESULT_OK) store.copy(data) else store.local(),
            result::success) { result.error("album", it.message, null) }
    }
}
