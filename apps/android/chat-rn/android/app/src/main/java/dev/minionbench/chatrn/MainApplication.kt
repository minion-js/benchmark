package dev.minionbench.chatrn

import android.app.Application
import com.facebook.imagepipeline.backends.okhttp3.OkHttpImagePipelineConfigFactory
import com.facebook.imagepipeline.core.DownsampleMode
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost
import com.facebook.react.modules.network.OkHttpClientProvider
import com.facebook.react.shell.MainPackageConfig

class MainApplication : Application(), ReactApplication {
  override val reactHost: ReactHost by lazy {
    // downsampling as in React Native, no disk cache as the specification asks
    val images =
        OkHttpImagePipelineConfigFactory.newBuilder(
                applicationContext,
                OkHttpClientProvider.createClient(),
            )
            .setDownsampleMode(DownsampleMode.AUTO)
            .setDiskCacheEnabled(false)
            .build()

    getDefaultReactHost(
        context = applicationContext,
        packageList =
            PackageList(this, MainPackageConfig(images))
                .packages
                .apply { add(ChatHostPackage()) },
    )
  }

  override fun onCreate() {
    super.onCreate()
    loadReactNative(this)
  }
}
