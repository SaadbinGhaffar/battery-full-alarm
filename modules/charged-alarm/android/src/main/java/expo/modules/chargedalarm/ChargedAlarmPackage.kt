package expo.modules.chargedalarm

import android.app.Application
import android.content.Context
import expo.modules.core.interfaces.ApplicationLifecycleListener
import expo.modules.core.interfaces.Package

/** Picks the lock-screen display up again whenever Android restarts the process. */
class ChargedAlarmPackage : Package {
  override fun createApplicationLifecycleListeners(context: Context): List<ApplicationLifecycleListener> =
    listOf(
      object : ApplicationLifecycleListener {
        override fun onCreate(application: Application) = LockDisplay.watch(application)
      }
    )
}
