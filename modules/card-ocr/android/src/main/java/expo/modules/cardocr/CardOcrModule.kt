package expo.modules.cardocr

import android.net.Uri
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * On-device OCR for card scanning. Returns recognised text lines in reading order;
 * the image never leaves the device and nothing is kept here.
 */
class CardOcrModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("CardOcr")

    AsyncFunction("recognizeTextAsync") { uri: String, promise: Promise ->
      val context = appContext.reactContext
      if (context == null) {
        promise.reject("ERR_CONTEXT", "React context is not available", null)
        return@AsyncFunction
      }

      val image = try {
        InputImage.fromFilePath(context, Uri.parse(uri))
      } catch (error: Exception) {
        promise.reject("ERR_IMAGE", "Could not read the image", error)
        return@AsyncFunction
      }

      val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
      recognizer.process(image)
        .addOnSuccessListener { result ->
          val lines = result.textBlocks.flatMap { block -> block.lines.map { it.text } }
          promise.resolve(lines)
          recognizer.close()
        }
        .addOnFailureListener { error ->
          promise.reject("ERR_OCR", error.message ?: "Text recognition failed", error)
          recognizer.close()
        }
    }
  }
}
