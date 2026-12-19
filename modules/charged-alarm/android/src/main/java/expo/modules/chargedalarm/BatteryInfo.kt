package expo.modules.chargedalarm

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.BatteryManager
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import java.security.MessageDigest

/**
 * Battery diagnostics expo-battery doesn't expose. Everything here is readable
 * without a permission. Values a device doesn't report are returned as null.
 */
internal object BatteryInfo {
  /**
   * No phone draws this many mA, so a larger reading proves the fuel gauge uses
   * the documented µA. Smaller ones are ambiguous: mA, or µA on an idle battery.
   */
  private const val MILLIAMP_CUTOFF = 10_000L
  private const val PREFS = "charged_battery_info"
  private const val KEY_MICROAMPS = "reports_microamps"

  fun read(context: Context): Map<String, Any?> {
    // ACTION_BATTERY_CHANGED is sticky: a null receiver returns the last value.
    val intent: Intent? = context.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
    val manager = context.getSystemService(Context.BATTERY_SERVICE) as? BatteryManager

    val level = intent?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: -1
    val scale = intent?.getIntExtra(BatteryManager.EXTRA_SCALE, -1) ?: -1
    val percent = if (level >= 0 && scale > 0) level * 100.0 / scale else null

    return mapOf(
      "percent" to percent,
      "temperature" to intent?.positive(BatteryManager.EXTRA_TEMPERATURE)?.let { it / 10.0 },
      "voltage" to intent?.positive(BatteryManager.EXTRA_VOLTAGE)?.let(::toVolts),
      "currentMa" to currentMa(context, manager),
      "health" to health(intent?.getIntExtra(BatteryManager.EXTRA_HEALTH, 0) ?: 0),
      "technology" to intent?.getStringExtra(BatteryManager.EXTRA_TECHNOLOGY)?.takeIf { it.isNotBlank() },
      "source" to source(intent?.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) ?: 0),
      "cycles" to cycles(intent),
      "capacityMah" to fullCapacityMah(manager, percent),
      "minutesToFull" to minutesToFull(manager)
    )
  }

  private fun Intent.positive(extra: String): Int? = getIntExtra(extra, 0).takeIf { it > 0 }

  /** Most phones report millivolts, a few report volts. */
  private fun toVolts(raw: Int): Double = if (raw > 1000) raw / 1000.0 else raw.toDouble()

  /**
   * Magnitude only: the sign convention differs between manufacturers. Once a
   * reading has proved the unit is µA, that's remembered for the small ones.
   */
  private fun currentMa(context: Context, manager: BatteryManager?): Double? {
    val raw = manager?.getLongProperty(BatteryManager.BATTERY_PROPERTY_CURRENT_NOW) ?: return null
    if (raw == Long.MIN_VALUE || raw == 0L) return null
    val magnitude = kotlin.math.abs(raw)
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val known = prefs.getBoolean(KEY_MICROAMPS, false)
    if (!known && magnitude >= MILLIAMP_CUTOFF) prefs.edit().putBoolean(KEY_MICROAMPS, true).apply()
    return if (known || magnitude >= MILLIAMP_CUTOFF) magnitude / 1000.0 else magnitude.toDouble()
  }

  /**
   * Estimate of what the battery holds when full today: the charge it holds now,
   * scaled up by the current level. Too noisy to use at low levels.
   */
  private fun fullCapacityMah(manager: BatteryManager?, percent: Double?): Double? {
    if (percent == null || percent < 20) return null
    val counter = manager?.getIntProperty(BatteryManager.BATTERY_PROPERTY_CHARGE_COUNTER) ?: return null
    if (counter <= 0) return null
    val mah = counter / 1000.0 / (percent / 100.0)
    return mah.takeIf { it in 500.0..20_000.0 }
  }

  private fun minutesToFull(manager: BatteryManager?): Double? {
    if (manager == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.P) return null
    val ms = manager.computeChargeTimeRemaining()
    return if (ms > 0) ms / 60_000.0 else null
  }

  private fun cycles(intent: Intent?): Int? {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE) return null
    return intent?.getIntExtra(BatteryManager.EXTRA_CYCLE_COUNT, -1)?.takeIf { it > 0 }
  }

  private fun health(value: Int): String? = when (value) {
    BatteryManager.BATTERY_HEALTH_GOOD -> "good"
    BatteryManager.BATTERY_HEALTH_OVERHEAT -> "overheat"
    BatteryManager.BATTERY_HEALTH_DEAD -> "dead"
    BatteryManager.BATTERY_HEALTH_OVER_VOLTAGE -> "overvoltage"
    BatteryManager.BATTERY_HEALTH_UNSPECIFIED_FAILURE -> "failure"
    BatteryManager.BATTERY_HEALTH_COLD -> "cold"
    else -> null
  }

  private fun source(plugged: Int): String? = when (plugged) {
    BatteryManager.BATTERY_PLUGGED_AC -> "ac"
    BatteryManager.BATTERY_PLUGGED_USB -> "usb"
    BatteryManager.BATTERY_PLUGGED_WIRELESS -> "wireless"
    8 -> "dock" // BATTERY_PLUGGED_DOCK, API 33
    else -> null
  }

  /** False when Android may pause the app's background alarm to save power. */
  fun isUnrestricted(context: Context): Boolean {
    val power = context.getSystemService(PowerManager::class.java) ?: return true
    return power.isIgnoringBatteryOptimizations(context.packageName)
  }

  /**
   * A stable, anonymous key for this install of the app on this device: a one-way
   * hash of ANDROID_ID, which is already scoped to our signing key. It survives a
   * reinstall, so the free trial can't be restarted by reinstalling.
   */
  @SuppressLint("HardwareIds")
  fun deviceKey(context: Context): String? {
    val id = Settings.Secure.getString(context.contentResolver, Settings.Secure.ANDROID_ID)
    if (id.isNullOrBlank()) return null
    return sha256("${context.packageName}:$id")
  }

  fun sha256(text: String): String =
    MessageDigest.getInstance("SHA-256").digest(text.toByteArray()).joinToString("") { "%02x".format(it) }
}
