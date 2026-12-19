package expo.modules.chargedalarm

import android.graphics.Color
import android.graphics.drawable.ColorDrawable
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.WindowManager
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultReactActivityDelegate

/**
 * The charging display over the lock screen. It's a screen of its own (the JS
 * component "ChargedDisplay"), in its own task, so nothing else of the app can
 * be reached without unlocking.
 */
class ChargingDisplayActivity : ReactActivity() {
  private val handler = Handler(Looper.getMainLooper())
  private val dim = Runnable { setBrightness(DIMMED) }
  private var dims = false

  override fun getMainComponentName(): String = "ChargedDisplay"

  override fun createReactActivityDelegate(): ReactActivityDelegate =
    DefaultReactActivityDelegate(this, mainComponentName)

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(null)
    LockDisplay.onShown(this)

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
      setShowWhenLocked(true)
      setTurnScreenOn(true)
    } else {
      @Suppress("DEPRECATION")
      window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
    }
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    // The scenes move slowly, so a high refresh rate would only cost power.
    window.attributes = window.attributes.apply { preferredRefreshRate = 60f }
    window.setBackgroundDrawable(ColorDrawable(Color.BLACK))
    WindowCompat.setDecorFitsSystemWindows(window, false)
    hideSystemBars()

    val options = LockDisplay.options(this)
    dims = options.dim
    dimSoon()
    if (options.minutes > 0) handler.postDelayed({ LockDisplay.dismiss() }, options.minutes * 60_000L)

    // The charger may have been pulled while this was opening.
    if (!LockDisplay.isPluggedIn(this)) finish()
  }

  override fun onWindowFocusChanged(hasFocus: Boolean) {
    super.onWindowFocusChanged(hasFocus)
    if (hasFocus) hideSystemBars()
  }

  /** Any touch brings the light back for a while. */
  override fun onUserInteraction() {
    super.onUserInteraction()
    if (!dims) return
    setBrightness(WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE)
    dimSoon()
  }

  override fun onDestroy() {
    handler.removeCallbacksAndMessages(null)
    LockDisplay.onGone(this)
    super.onDestroy()
  }

  override fun invokeDefaultOnBackPressed() {
    LockDisplay.dismiss()
  }

  private fun hideSystemBars() {
    WindowInsetsControllerCompat(window, window.decorView).apply {
      systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
      hide(WindowInsetsCompat.Type.systemBars())
    }
  }

  private fun dimSoon() {
    handler.removeCallbacks(dim)
    if (dims) handler.postDelayed(dim, DIM_AFTER_MS)
  }

  private fun setBrightness(value: Float) {
    window.attributes = window.attributes.apply { screenBrightness = value }
  }

  private companion object {
    const val DIM_AFTER_MS = 15_000L
    const val DIMMED = 0.12f
  }
}
