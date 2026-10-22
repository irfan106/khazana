import ExpoModulesCore
import UIKit
import Vision

/// On-device OCR for card scanning using Apple's Vision framework.
/// Returns recognised text lines, top to bottom; nothing is stored.
public class CardOcrModule: Module {
  public func definition() -> ModuleDefinition {
    Name("CardOcr")

    AsyncFunction("recognizeTextAsync") { (uri: URL, promise: Promise) in
      guard let image = UIImage(contentsOfFile: uri.path), let cgImage = image.cgImage else {
        promise.reject("ERR_IMAGE", "Could not read the image")
        return
      }

      let request = VNRecognizeTextRequest { request, error in
        if let error = error {
          promise.reject("ERR_OCR", error.localizedDescription)
          return
        }
        let observations = (request.results as? [VNRecognizedTextObservation]) ?? []
        // Vision's origin is bottom-left: sort top-to-bottom, then left-to-right.
        let lines = observations
          .sorted { a, b in
            abs(a.boundingBox.midY - b.boundingBox.midY) > 0.02
              ? a.boundingBox.midY > b.boundingBox.midY
              : a.boundingBox.minX < b.boundingBox.minX
          }
          .compactMap { $0.topCandidates(1).first?.string }
        promise.resolve(lines)
      }
      request.recognitionLevel = .accurate
      request.usesLanguageCorrection = false

      let handler = VNImageRequestHandler(
        cgImage: cgImage,
        orientation: CGImagePropertyOrientation(image.imageOrientation),
        options: [:]
      )
      DispatchQueue.global(qos: .userInitiated).async {
        do {
          try handler.perform([request])
        } catch {
          promise.reject("ERR_OCR", error.localizedDescription)
        }
      }
    }

    // Words with their boxes as fractions of the image (top-left origin), for masking.
    AsyncFunction("recognizeWordsAsync") { (uri: URL, promise: Promise) in
      guard let image = UIImage(contentsOfFile: uri.path), let cgImage = image.cgImage else {
        promise.reject("ERR_IMAGE", "Could not read the image")
        return
      }

      let request = VNRecognizeTextRequest { request, error in
        if let error = error {
          promise.reject("ERR_OCR", error.localizedDescription)
          return
        }
        var words: [[String: Any]] = []
        for observation in (request.results as? [VNRecognizedTextObservation]) ?? [] {
          guard let candidate = observation.topCandidates(1).first else { continue }
          let text = candidate.string
          text.enumerateSubstrings(in: text.startIndex..<text.endIndex, options: .byWords) {
            word, range, _, _ in
            guard let word = word,
              let box = try? candidate.boundingBox(for: range)?.boundingBox
            else { return }
            words.append([
              "text": word,
              "x": box.minX,
              "y": 1 - box.maxY,
              "width": box.width,
              "height": box.height,
            ])
          }
        }
        promise.resolve(words)
      }
      request.recognitionLevel = .accurate
      request.usesLanguageCorrection = false

      let handler = VNImageRequestHandler(
        cgImage: cgImage,
        orientation: CGImagePropertyOrientation(image.imageOrientation),
        options: [:]
      )
      DispatchQueue.global(qos: .userInitiated).async {
        do {
          try handler.perform([request])
        } catch {
          promise.reject("ERR_OCR", error.localizedDescription)
        }
      }
    }
  }
}

private extension CGImagePropertyOrientation {
  init(_ orientation: UIImage.Orientation) {
    switch orientation {
    case .up: self = .up
    case .upMirrored: self = .upMirrored
    case .down: self = .down
    case .downMirrored: self = .downMirrored
    case .left: self = .left
    case .leftMirrored: self = .leftMirrored
    case .right: self = .right
    case .rightMirrored: self = .rightMirrored
    @unknown default: self = .up
    }
  }
}
