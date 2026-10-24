package expo.modules.monotonicclock

import android.os.SystemClock
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * A clock the user can't move: milliseconds since boot, deep sleep included, plus the
 * boot count so a reboot (which resets that clock) can be told apart.
 */
class MonotonicClockModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("MonotonicClock")

    Function("elapsedRealtimeMs") {
      SystemClock.elapsedRealtime().toDouble()
    }

    Function("bootId") {
      val resolver = appContext.reactContext?.contentResolver
      if (resolver == null) {
        null
      } else {
        try {
          Settings.Global.getInt(resolver, Settings.Global.BOOT_COUNT).toString()
        } catch (_: Settings.SettingNotFoundException) {
          null
        }
      }
    }
  }
}
