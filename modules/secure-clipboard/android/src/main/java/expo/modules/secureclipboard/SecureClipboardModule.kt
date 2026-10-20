package expo.modules.secureclipboard

import android.content.ClipData
import android.content.ClipDescription
import android.content.ClipboardManager
import android.content.Context
import android.os.Build
import android.os.PersistableBundle
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Copies a secret marked as sensitive, so Android 13+ hides it in the clipboard
 * preview / editor overlay and keyboards don't surface it as a suggestion.
 */
class SecureClipboardModule : Module() {
  private val clipboard: ClipboardManager
    get() = appContext.reactContext?.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
      ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("SecureClipboard")

    // expiresInSeconds is iOS-only (Android has no expiring clips; JS clears it instead).
    AsyncFunction("setSensitiveStringAsync") { value: String, _: Double ->
      val clip = ClipData.newPlainText("", value)
      clip.description.extras = PersistableBundle().apply {
        val key = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
          ClipDescription.EXTRA_IS_SENSITIVE
        } else {
          "android.content.extra.IS_SENSITIVE"
        }
        putBoolean(key, true)
      }
      clipboard.setPrimaryClip(clip)
      true
    }
  }
}
