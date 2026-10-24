package expo.modules.hardwarekey

import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyInfo
import android.security.keystore.KeyProperties
import android.util.Base64
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.security.KeyStore
import java.security.ProviderException
import javax.crypto.KeyGenerator
import javax.crypto.Mac
import javax.crypto.SecretKey
import javax.crypto.SecretKeyFactory

private const val PROVIDER = "AndroidKeyStore"
private const val MAC_ALGORITHM = "HmacSHA256"

class KeyMissingException(alias: String) :
  CodedException("ERR_KEY_MISSING", "No hardware key named $alias.", null)

/**
 * HMAC-SHA256 with a key that lives in the Android Keystore (StrongBox when the phone has
 * one, otherwise the TEE) and can't be exported. Mixing its output into the PIN key means
 * every PIN guess has to run on this phone's secure hardware, not on an attacker's
 * computer. The key needs no user authentication, so it isn't invalidated by changing
 * the screen lock or enrolling a fingerprint.
 */
class HardwareKeyModule : Module() {
  private val keyStore: KeyStore by lazy { KeyStore.getInstance(PROVIDER).apply { load(null) } }

  override fun definition() = ModuleDefinition {
    Name("HardwareKey")

    // `create` makes the key when it doesn't exist yet. Without it a missing key is an
    // error, never a silently different MAC (which would look like a wrong PIN).
    AsyncFunction("macAsync") { alias: String, dataBase64: String, create: Boolean ->
      val key = if (create) loadOrCreateKey(alias) else loadKey(alias) ?: throw KeyMissingException(alias)
      val data = Base64.decode(dataBase64, Base64.NO_WRAP)
      try {
        val mac = Mac.getInstance(MAC_ALGORITHM)
        mac.init(key)
        Base64.encodeToString(mac.doFinal(data), Base64.NO_WRAP)
      } finally {
        data.fill(0)
      }
    }

    // Where the key lives, for diagnostics.
    AsyncFunction("infoAsync") { alias: String ->
      val key = loadKey(alias)
        ?: return@AsyncFunction mapOf("exists" to false, "strongBox" to false, "secureHardware" to false)
      val info = SecretKeyFactory.getInstance(key.algorithm, PROVIDER)
        .getKeySpec(key, KeyInfo::class.java) as KeyInfo
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        val level = info.securityLevel
        mapOf(
          "exists" to true,
          "strongBox" to (level == KeyProperties.SECURITY_LEVEL_STRONGBOX),
          "secureHardware" to (
            level == KeyProperties.SECURITY_LEVEL_STRONGBOX ||
              level == KeyProperties.SECURITY_LEVEL_TRUSTED_ENVIRONMENT
            ),
        )
      } else {
        @Suppress("DEPRECATION")
        mapOf("exists" to true, "strongBox" to false, "secureHardware" to info.isInsideSecureHardware)
      }
    }

    AsyncFunction("deleteKeyAsync") { alias: String ->
      if (keyStore.containsAlias(alias)) keyStore.deleteEntry(alias)
    }
  }

  private fun loadKey(alias: String): SecretKey? =
    (keyStore.getEntry(alias, null) as? KeyStore.SecretKeyEntry)?.secretKey

  /** Synchronized so two first calls can't each generate (and overwrite) a key. */
  @Synchronized
  private fun loadOrCreateKey(alias: String): SecretKey {
    loadKey(alias)?.let { return it }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      try {
        return generateKey(alias, strongBox = true)
      } catch (_: ProviderException) {
        // No StrongBox (StrongBoxUnavailableException) or it refused the key: use the TEE.
      }
    }
    return generateKey(alias, strongBox = false)
  }

  private fun generateKey(alias: String, strongBox: Boolean): SecretKey {
    val spec = KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_SIGN).apply {
      if (strongBox && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) setIsStrongBoxBacked(true)
    }.build()
    val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_HMAC_SHA256, PROVIDER)
    generator.init(spec)
    return generator.generateKey()
  }
}
