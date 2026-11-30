package com.manganova.manga.reader.org

import android.app.Application
import com.appcore.AppCore
import com.appcore.CrashHandler
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      packageList =
        PackageList(this).packages.apply {
          add(AppPackage())
        },
      jsBundleFilePath = resolveJsBundle(),
    )
  }

  // An OTA bundle from react-native-app-core wins over the bundled one, for the same app version only.
  // Its CrashHandler swallows a crash in the first two seconds and restarts on the previous bundle,
  // so it is installed only while an OTA bundle runs. The bundled one crashes normally.
  private fun resolveJsBundle(): String {
    val bundle = AppCore.bundleJS(applicationContext, false)
    if (!bundle.startsWith("assets://")) {
      Thread.setDefaultUncaughtExceptionHandler(CrashHandler(applicationContext))
    }
    return bundle
  }

  override fun onCreate() {
    super.onCreate()
    loadReactNative(this)
  }
}
