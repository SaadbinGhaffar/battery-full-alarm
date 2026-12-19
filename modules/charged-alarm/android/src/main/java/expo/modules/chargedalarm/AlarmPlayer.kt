package expo.modules.chargedalarm

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.VibrationAttributes
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.util.Log

/**
 * Plays the looping "charged" alarm the way a clock app does:
 *
 *  - USAGE_ALARM audio, so it follows the alarm volume (not media volume),
 *    rings in silent/vibrate mode and passes Do Not Disturb's alarm exception.
 *  - A partial wake lock while playing (MediaPlayer.setWakeMode), so it keeps
 *    ringing with the screen off.
 *  - Alarm-usage vibration that repeats until stopped.
 *  - A choice of tones, a volume, and an optional gentle fade-in.
 *  - A safety timeout so a forgotten alarm can't ring forever.
 *
 * The process stays alive in the background thanks to the app's foreground
 * service; this object only needs to own the player.
 */
internal object AlarmPlayer {
  private const val TAG = "ChargedAlarm"
  private const val SOUND_RES_NAME = "alarm" // res/raw/alarm.wav (expo-notifications plugin)
  private const val AUTO_STOP_MS = 10 * 60 * 1000L
  private const val PREVIEW_MS = 4_000L
  private const val FADE_STEP_MS = 250L
  private const val FADE_START = 0.05f
  const val FADE_MS = 20_000L
  const val KIND_CHARGE = "charge"
  const val KIND_THEFT = "theft"
  private val VIBRATION_PATTERN = longArrayOf(0, 600, 400, 600, 900)

  private val alarmAttributes: AudioAttributes = AudioAttributes.Builder()
    .setUsage(AudioAttributes.USAGE_ALARM)
    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
    .build()

  private val mainHandler = Handler(Looper.getMainLooper())
  private val autoStop = Runnable { appContext?.let { stop(it) } ?: stop() }

  private val endPreview = Runnable { stopPreview() }

  private var player: MediaPlayer? = null
  private var vibrator: Vibrator? = null
  private var audioManager: AudioManager? = null
  private var focusRequest: AudioFocusRequest? = null
  private var appContext: Context? = null
  private var previewPlayer: MediaPlayer? = null
  private var fade: Runnable? = null
  private var restoreVolume: Int? = null // the user's alarm volume before we raised it

  /** Called when the alarm stops from outside JS (notification, timeout). */
  @Volatile
  var onStopped: (() -> Unit)? = null

  @Volatile
  var isRinging = false
    private set

  /** Kind of the alarm that is ringing, or null when silent. */
  @Volatile
  var ringingKind: String? = null
    private set

  /**
   * Ring (sound and/or vibration) and, if asked to, show the alarm notification.
   * The notification is always shown while ringing, since its STOP button is the
   * way to stop the alarm from the lock screen.
   */
  @Synchronized
  fun start(context: Context, options: AlarmOptions) {
    stopPreview()
    release()
    val ctx = context.applicationContext
    appContext = ctx

    if (options.sound) startSound(ctx, options)
    if (options.vibrate) startVibration(ctx)

    isRinging = player != null || vibrator != null
    ringingKind = if (isRinging) options.kind else null
    if (isRinging) mainHandler.postDelayed(autoStop, AUTO_STOP_MS)
    if (isRinging || options.notify) {
      AlarmNotification.show(ctx, options.title, options.body, stoppable = options.kind != KIND_THEFT)
    }
  }

  /** Play a few seconds of a tone, for the tone picker. Never interrupts an alarm. */
  @Synchronized
  fun preview(context: Context, tone: String, volume: Double) {
    stopPreview()
    if (isRinging) return
    val mp = MediaPlayer()
    try {
      mp.setAudioAttributes(alarmAttributes)
      setAlarmSource(context.applicationContext, mp, tone)
      val v = volume.toFloat().coerceIn(0f, 1f)
      mp.setVolume(v, v)
      mp.isLooping = true
      mp.prepare()
      mp.start()
      previewPlayer = mp
      mainHandler.postDelayed(endPreview, PREVIEW_MS)
    } catch (e: Exception) {
      Log.e(TAG, "Could not preview tone $tone", e)
      mp.release()
    }
  }

  @Synchronized
  fun stopPreview() {
    mainHandler.removeCallbacks(endPreview)
    previewPlayer?.release()
    previewPlayer = null
  }

  /** Stop requested by JS: no need to echo an event back. */
  @Synchronized
  fun stop() {
    release()
    appContext?.let { AlarmNotification.cancel(it) }
  }

  /** Stop from the notification / timeout: also tell JS so its UI updates. */
  @Synchronized
  fun stop(context: Context) {
    release()
    AlarmNotification.cancel(context.applicationContext)
    onStopped?.invoke()
  }

  private fun release() {
    mainHandler.removeCallbacks(autoStop)
    fade?.let { mainHandler.removeCallbacks(it) }
    fade = null

    player?.let {
      try {
        if (it.isPlaying) it.stop()
      } catch (e: IllegalStateException) {
        Log.w(TAG, "stop() on an unprepared player", e)
      }
      it.release()
    }
    player = null

    vibrator?.cancel()
    vibrator = null

    restoreAlarmVolume()
    abandonFocus()
    isRinging = false
    ringingKind = null
  }

  private fun startSound(context: Context, options: AlarmOptions) {
    val mp = MediaPlayer()
    try {
      mp.setAudioAttributes(alarmAttributes)
      setAlarmSource(context, mp, options.tone)
      mp.isLooping = true
      mp.setWakeMode(context, PowerManager.PARTIAL_WAKE_LOCK)
      mp.prepare()
      requestFocus(context)
      if (options.maxVolume) raiseAlarmVolume(context)
      val target = options.volume.toFloat().coerceIn(0f, 1f)
      val first = if (options.fadeIn) minOf(FADE_START, target) else target
      mp.setVolume(first, first)
      mp.start()
      player = mp
      if (options.fadeIn) startFade(mp, first, target)
    } catch (e: Exception) {
      Log.e(TAG, "Could not start alarm sound", e)
      mp.release()
    }
  }

  private fun startFade(mp: MediaPlayer, from: Float, to: Float) {
    var elapsed = 0L
    val step = object : Runnable {
      override fun run() {
        synchronized(AlarmPlayer) {
          if (player !== mp) return // stopped or replaced
          elapsed += FADE_STEP_MS
          val v = from + (to - from) * (elapsed.toFloat() / FADE_MS).coerceAtMost(1f)
          mp.setVolume(v, v)
          if (elapsed < FADE_MS) mainHandler.postDelayed(this, FADE_STEP_MS)
        }
      }
    }
    fade = step
    mainHandler.postDelayed(step, FADE_STEP_MS)
  }

  private fun raiseAlarmVolume(context: Context) {
    val am = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return
    try {
      val before = am.getStreamVolume(AudioManager.STREAM_ALARM)
      am.setStreamVolume(AudioManager.STREAM_ALARM, am.getStreamMaxVolume(AudioManager.STREAM_ALARM), 0)
      restoreVolume = before
    } catch (e: SecurityException) {
      Log.w(TAG, "Not allowed to change the alarm volume", e)
    }
  }

  private fun restoreAlarmVolume() {
    val volume = restoreVolume ?: return
    restoreVolume = null
    val am = appContext?.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return
    try {
      am.setStreamVolume(AudioManager.STREAM_ALARM, volume, 0)
    } catch (e: SecurityException) {
      Log.w(TAG, "Could not restore the alarm volume", e)
    }
  }

  /** Extra tones ship in this module's res/raw (see scripts/make_tones.py). */
  private fun toneResource(context: Context, tone: String): Int = when (tone) {
    "siren" -> R.raw.charged_tone_siren
    "arcade" -> R.raw.charged_tone_arcade
    "digital" -> R.raw.charged_tone_digital
    "chime" -> R.raw.charged_tone_chime
    "radar" -> R.raw.charged_tone_radar
    else -> classicResource(context)
  }

  @Suppress("DiscouragedApi")
  private fun classicResource(context: Context): Int =
    context.resources.getIdentifier(SOUND_RES_NAME, "raw", context.packageName)

  /** The chosen tone, falling back to the user's system alarm sound. */
  private fun setAlarmSource(context: Context, mp: MediaPlayer, tone: String) {
    val resId = toneResource(context, tone)
    if (resId != 0) {
      context.resources.openRawResourceFd(resId).use { afd ->
        mp.setDataSource(afd.fileDescriptor, afd.startOffset, afd.length)
      }
      return
    }
    val fallback = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
      ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
    mp.setDataSource(context, fallback)
  }

  private fun startVibration(context: Context) {
    val vib = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      context.getSystemService(VibratorManager::class.java)?.defaultVibrator
    } else {
      @Suppress("DEPRECATION")
      context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
    }
    if (vib == null || !vib.hasVibrator()) return

    try {
      when {
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU -> vib.vibrate(
          VibrationEffect.createWaveform(VIBRATION_PATTERN, 0),
          VibrationAttributes.createForUsage(VibrationAttributes.USAGE_ALARM)
        )
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.O -> {
          @Suppress("DEPRECATION")
          vib.vibrate(VibrationEffect.createWaveform(VIBRATION_PATTERN, 0), alarmAttributes)
        }
        else -> {
          @Suppress("DEPRECATION")
          vib.vibrate(VIBRATION_PATTERN, 0)
        }
      }
      vibrator = vib
    } catch (e: Exception) {
      Log.e(TAG, "Could not start vibration", e)
    }
  }

  /** Ask other audio (music, videos) to pause while the alarm rings. */
  private fun requestFocus(context: Context) {
    val am = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return
    audioManager = am
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val request = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
        .setAudioAttributes(alarmAttributes)
        .build()
      focusRequest = request
      am.requestAudioFocus(request)
    } else {
      @Suppress("DEPRECATION")
      am.requestAudioFocus(null, AudioManager.STREAM_ALARM, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
    }
  }

  private fun abandonFocus() {
    val am = audioManager ?: return
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      focusRequest?.let { am.abandonAudioFocusRequest(it) }
    } else {
      @Suppress("DEPRECATION")
      am.abandonAudioFocus(null)
    }
    focusRequest = null
    audioManager = null
  }
}
