package expo.modules.chargedalarm

import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.text.format.DateFormat
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * JS bridge for [AlarmPlayer] (a real alarm that rings on the ALARM stream,
 * keeps going in the background, and shows a notification whose STOP button
 * works natively), for [BatteryInfo] (temperature, voltage, power, health) and
 * for [LockDisplay] (the charging display over the lock screen).
 */
class ChargedAlarmModule : Module() {
  private val context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private fun onMain(action: () -> Unit) {
    Handler(Looper.getMainLooper()).post(action)
  }

  override fun definition() = ModuleDefinition {
    Name("ChargedAlarm")

    // Fired when the alarm is stopped from the notification or times out.
    Events("onStop")

    OnCreate {
      AlarmPlayer.onStopped = { sendEvent("onStop", emptyMap<String, Any>()) }
    }

    OnDestroy {
      AlarmPlayer.onStopped = null
    }

    Function("start") { options: AlarmOptions ->
      AlarmPlayer.start(context, options)
    }

    Function("stop") {
      AlarmPlayer.stop()
    }

    Function("isRinging") {
      AlarmPlayer.isRinging
    }

    // What is ringing, so a restarted JS runtime still asks for the PIN.
    Function("ringingKind") {
      AlarmPlayer.ringingKind
    }

    Function("preview") { tone: String, volume: Double ->
      AlarmPlayer.preview(context, tone, volume)
    }

    Function("stopPreview") {
      AlarmPlayer.stopPreview()
    }

    Function("getBatteryInfo") {
      BatteryInfo.read(context)
    }

    Function("isUnrestricted") {
      BatteryInfo.isUnrestricted(context)
    }

    // Opens the system list where the user can exempt the app themselves.
    Function("openBatterySettings") {
      val intent = Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      try {
        context.startActivity(intent)
        true
      } catch (e: ActivityNotFoundException) {
        false
      }
    }

    // ---- Charging display over the lock screen

    Function("setLockDisplay") { enabled: Boolean, minutes: Int, dim: Boolean ->
      onMain { LockDisplay.configure(context, LockDisplay.Options(enabled, minutes, dim)) }
    }

    Function("canShowLockDisplay") {
      LockDisplay.isAllowed(context)
    }

    // "Display over other apps", for this app.
    Function("openOverlaySettings") {
      val intent = Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:${context.packageName}"))
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      try {
        context.startActivity(intent)
        true
      } catch (e: ActivityNotFoundException) {
        false
      }
    }

    Function("isLockDisplayShowing") {
      LockDisplay.isShowing()
    }

    Function("dismissLockDisplay") {
      onMain { LockDisplay.dismiss() }
    }

    Function("unlockFromDisplay") {
      onMain { LockDisplay.unlock() }
    }

    Function("is24Hour") {
      DateFormat.is24HourFormat(context)
    }

    Function("sha256") { text: String ->
      BatteryInfo.sha256(text)
    }

    Function("getDeviceKey") {
      BatteryInfo.deviceKey(context)
    }
  }
}
