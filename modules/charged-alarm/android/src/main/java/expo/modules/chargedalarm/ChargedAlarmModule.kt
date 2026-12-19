package expo.modules.chargedalarm

import android.content.ActivityNotFoundException
import android.content.Intent
import android.provider.Settings
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * JS bridge for [AlarmPlayer] (a real alarm that rings on the ALARM stream,
 * keeps going in the background, and shows a notification whose STOP button
 * works natively) and for [BatteryInfo] (temperature, voltage, power, health).
 */
class ChargedAlarmModule : Module() {
  private val context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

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

    Function("getDeviceKey") {
      BatteryInfo.deviceKey(context)
    }
  }
}
