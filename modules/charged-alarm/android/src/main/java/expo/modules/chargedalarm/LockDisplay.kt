package expo.modules.chargedalarm

import android.annotation.SuppressLint
import android.app.KeyguardManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.media.AudioManager
import android.os.BatteryManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.provider.Settings
import android.util.Log
import java.lang.ref.WeakReference

/**
 * Opens [ChargingDisplayActivity] over the lock screen while the phone charges.
 *
 * Android delivers screen and charger events only to a running process, so this
 * depends on the foreground monitor keeping the app alive. Opening a screen from
 * the background needs "Display over other apps", which the user grants.
 *
 * Pressing the power button (or closing the display) while it shows means "not
 * now": it stays away until the phone is unlocked or plugged in again.
 */
internal object LockDisplay {
  private const val TAG = "ChargedDisplay"
  private const val PREFS = "charged_lock_display"
  private const val SETTLE_MS = 700L // let the screen finish turning off, or Android its own charging animation

  private val handler = Handler(Looper.getMainLooper())
  private var receiver: BroadcastReceiver? = null
  private var dismissed = false
  private var showing: WeakReference<ChargingDisplayActivity>? = null

  data class Options(val enabled: Boolean, val minutes: Int, val dim: Boolean)

  fun options(context: Context): Options {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    return Options(prefs.getBoolean("enabled", false), prefs.getInt("minutes", 0), prefs.getBoolean("dim", true))
  }

  fun configure(context: Context, options: Options) {
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
      .putBoolean("enabled", options.enabled)
      .putInt("minutes", options.minutes)
      .putBoolean("dim", options.dim)
      .apply()
    if (options.enabled) watch(context) else unwatch(context)
  }

  fun isAllowed(context: Context): Boolean = Settings.canDrawOverlays(context)

  /** Listen for the screen and the charger, if the display is switched on. */
  fun watch(context: Context) {
    if (receiver != null || !options(context).enabled) return
    val app = context.applicationContext
    val next = object : BroadcastReceiver() {
      override fun onReceive(context: Context, intent: Intent) = onEvent(app, intent.action)
    }
    val filter = IntentFilter().apply {
      addAction(Intent.ACTION_SCREEN_OFF)
      addAction(Intent.ACTION_USER_PRESENT)
      addAction(Intent.ACTION_POWER_CONNECTED)
      addAction(Intent.ACTION_POWER_DISCONNECTED)
    }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      app.registerReceiver(next, filter, Context.RECEIVER_NOT_EXPORTED)
    } else {
      @SuppressLint("UnspecifiedRegisterReceiverFlag")
      app.registerReceiver(next, filter)
    }
    receiver = next
  }

  private fun unwatch(context: Context) {
    handler.removeCallbacksAndMessages(null)
    receiver?.let { context.applicationContext.unregisterReceiver(it) }
    receiver = null
    close()
  }

  private fun onEvent(context: Context, action: String?) {
    when (action) {
      Intent.ACTION_SCREEN_OFF ->
        if (isShowing()) dismiss() else if (!dismissed) openSoon(context)
      Intent.ACTION_POWER_CONNECTED -> {
        dismissed = false
        openSoon(context)
      }
      Intent.ACTION_POWER_DISCONNECTED -> {
        dismissed = false
        handler.removeCallbacksAndMessages(null)
        close()
      }
      Intent.ACTION_USER_PRESENT -> {
        dismissed = false
        handler.removeCallbacksAndMessages(null)
        close()
      }
    }
  }

  private fun openSoon(context: Context) {
    // The processor may sleep right after the screen does; stay up until we've opened.
    val power = context.getSystemService(PowerManager::class.java)
    power?.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "charged:display")?.acquire(SETTLE_MS + 2000)
    handler.removeCallbacksAndMessages(null)
    handler.postDelayed({ if (shouldOpen(context)) open(context) }, SETTLE_MS)
  }

  private fun shouldOpen(context: Context): Boolean {
    val away = context.getSystemService(KeyguardManager::class.java)?.isKeyguardLocked == true ||
      context.getSystemService(PowerManager::class.java)?.isInteractive == false
    val inCall = context.getSystemService(AudioManager::class.java)?.mode != AudioManager.MODE_NORMAL
    val siren = AlarmPlayer.isRinging && AlarmPlayer.ringingKind == AlarmPlayer.KIND_THEFT
    return options(context).enabled && isAllowed(context) && !dismissed && away && !inCall && !siren && isPluggedIn(context)
  }

  private fun open(context: Context) {
    try {
      context.startActivity(
        Intent(context, ChargingDisplayActivity::class.java)
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_ANIMATION or Intent.FLAG_ACTIVITY_NO_USER_ACTION)
      )
    } catch (e: RuntimeException) {
      Log.w(TAG, "Can't open the charging display", e)
    }
  }

  /** True from the moment it's created until it starts closing. */
  fun isShowing(): Boolean = showing?.get()?.isFinishing == false

  private fun close() {
    showing?.get()?.finish()
  }

  /** Ask for the PIN or fingerprint, and leave once the phone is unlocked. */
  fun unlock() {
    val activity = showing?.get() ?: return
    val keyguard = activity.getSystemService(KeyguardManager::class.java)
    if (keyguard?.isKeyguardLocked != true) {
      close() // nothing to unlock
    } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      keyguard.requestDismissKeyguard(activity, object : KeyguardManager.KeyguardDismissCallback() {
        override fun onDismissSucceeded() = close()
      })
    } else {
      dismiss() // back to the lock screen
    }
  }

  /** Closed on purpose: stay away for now. */
  fun dismiss() {
    dismissed = true
    close()
  }

  fun onShown(activity: ChargingDisplayActivity) {
    showing = WeakReference(activity)
  }

  fun onGone(activity: ChargingDisplayActivity) {
    if (showing?.get() === activity) showing = null
  }

  fun isPluggedIn(context: Context): Boolean {
    val battery = context.applicationContext.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
    return (battery?.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) ?: 0) != 0
  }
}
