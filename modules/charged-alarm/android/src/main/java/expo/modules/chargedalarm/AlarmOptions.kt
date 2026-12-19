package expo.modules.chargedalarm

import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

/** How to ring. Mirrors the options object passed by src/services/alarm.js. */
class AlarmOptions : Record {
  @Field val sound: Boolean = true
  @Field val vibrate: Boolean = true
  @Field val notify: Boolean = false
  @Field val title: String = "Charged"
  @Field val body: String = ""

  /** "charge" | "low" | "heat" | "theft". A theft siren can't be stopped from its notification. */
  @Field val kind: String = AlarmPlayer.KIND_CHARGE

  /** Key of a bundled tone, see AlarmPlayer.toneResource. */
  @Field val tone: String = "classic"

  /** Player volume, 0..1, relative to the phone's alarm volume. */
  @Field val volume: Double = 1.0

  /** Start quietly and rise to [volume] over [AlarmPlayer.FADE_MS]. */
  @Field val fadeIn: Boolean = false

  /** Raise the phone's alarm volume to maximum while ringing (restored after). */
  @Field val maxVolume: Boolean = false
}
