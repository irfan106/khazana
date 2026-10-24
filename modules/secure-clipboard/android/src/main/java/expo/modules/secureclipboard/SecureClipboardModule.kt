package expo.modules.secureclipboard

import android.content.ClipData
import android.content.ClipDescription
import android.content.ClipboardManager
import android.content.Context
import android.content.SharedPreferences
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PersistableBundle
import android.os.SystemClock
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.UUID

/**
 * Copies a secret marked as sensitive (hidden in the clipboard preview on Android 13+,
 * never offered as a keyboard suggestion) and clears it natively after a timeout.
 *
 * Android 10+ won't let a background app read the clipboard, so the clear can't check
 * the contents. Each copy gets a random label instead: while the clipboard is readable
 * (app in front) only our own clip is cleared; while it isn't (app in the background,
 * the usual case after copying) the clipboard is cleared regardless — a secret left
 * behind is worse than wiping something copied since. The timer runs on the main
 * looper, so it fires while backgrounded, and a pending clear survives the process
 * being killed (it runs at the next start).
 */
class SecureClipboardModule : Module() {
  private val handler = Handler(Looper.getMainLooper())
  private val clearTask = Runnable { clearIfOurs() }

  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private val clipboard: ClipboardManager?
    get() = appContext.reactContext?.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager

  private val prefs: SharedPreferences
    get() = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  override fun definition() = ModuleDefinition {
    Name("SecureClipboard")

    OnCreate {
      // A clear that was due while the process was gone.
      val label = appContext.reactContext?.let { prefs.getString(KEY_LABEL, null) }
      if (label != null) {
        val dueAt = prefs.getLong(KEY_DUE_WALL, 0L)
        val delay = (dueAt - System.currentTimeMillis()).coerceIn(0L, MAX_DELAY_MS)
        handler.postDelayed(clearTask, delay)
      }
    }

    OnDestroy {
      handler.removeCallbacks(clearTask)
    }

    AsyncFunction("setSensitiveStringAsync") { value: String, expiresInSeconds: Double ->
      val manager = clipboard ?: throw Exceptions.ReactContextLost()
      val label = "vaultlet:" + UUID.randomUUID().toString()
      val clip = ClipData.newPlainText(label, value)
      clip.description.extras = PersistableBundle().apply {
        val key = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
          ClipDescription.EXTRA_IS_SENSITIVE
        } else {
          "android.content.extra.IS_SENSITIVE"
        }
        putBoolean(key, true)
      }
      manager.setPrimaryClip(clip)

      val delay = (expiresInSeconds * 1000).toLong().coerceIn(0L, MAX_DELAY_MS)
      prefs.edit()
        .putString(KEY_LABEL, label)
        .putLong(KEY_DUE_WALL, System.currentTimeMillis() + delay)
        .apply()
      handler.removeCallbacks(clearTask)
      handler.postAtTime(clearTask, SystemClock.uptimeMillis() + delay)
      true
    }.runOnQueue(Queues.MAIN)

    /** Clears our copy now (vault locked). True when something was cleared. */
    AsyncFunction("clearSensitiveAsync") {
      handler.removeCallbacks(clearTask)
      clearIfOurs()
    }.runOnQueue(Queues.MAIN)
  }

  private fun clearIfOurs(): Boolean {
    val reactContext = appContext.reactContext ?: return false
    val preferences = reactContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val label = preferences.getString(KEY_LABEL, null) ?: return false
    preferences.edit().remove(KEY_LABEL).remove(KEY_DUE_WALL).apply()
    val manager = clipboard ?: return false

    // Null when we may not look (background) — or when the clipboard is empty.
    val description = try {
      manager.primaryClipDescription
    } catch (_: SecurityException) {
      null
    }
    if (description != null && description.label?.toString() != label) return false

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      manager.clearPrimaryClip()
    } else {
      manager.setPrimaryClip(ClipData.newPlainText("", ""))
    }
    return true
  }

  private companion object {
    const val PREFS = "vaultlet.secure-clipboard"
    const val KEY_LABEL = "label"
    const val KEY_DUE_WALL = "dueAt"
    const val MAX_DELAY_MS = 10 * 60_000L
  }
}
