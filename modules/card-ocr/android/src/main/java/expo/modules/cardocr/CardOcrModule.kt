package expo.modules.cardocr

import android.net.Uri
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * On-device OCR for card scanning and document masking. Returns recognised text lines in reading order;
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

    // Words with their boxes as fractions of the image, for hiding parts of a document.
    AsyncFunction("recognizeWordsAsync") { uri: String, promise: Promise ->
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
      val width = image.width.toDouble()
      val height = image.height.toDouble()

      val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
      recognizer.process(image)
        .addOnSuccessListener { result ->
          val words = result.textBlocks.flatMap { block ->
            block.lines.flatMap { line ->
              line.elements.mapNotNull { element ->
                val box = element.boundingBox ?: return@mapNotNull null
                mapOf(
                  "text" to element.text,
                  "x" to box.left / width,
                  "y" to box.top / height,
                  "width" to box.width() / width,
                  "height" to box.height() / height,
                )
              }
            }
          }
          promise.resolve(words)
          recognizer.close()
        }
        .addOnFailureListener { error ->
          promise.reject("ERR_OCR", error.message ?: "Text recognition failed", error)
          recognizer.close()
        }
    }
  }
}
