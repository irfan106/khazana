import ExpoModulesCore
import UIKit
import UniformTypeIdentifiers

/// Copies a secret local-only (never synced to other devices via Universal Clipboard)
/// with a system-enforced expiry. `clearSensitiveAsync` removes it early (vault locked)
/// if nothing was copied since — checked by change count, so the contents are never
/// read (and no paste banner shows).
public class SecureClipboardModule: Module {
  private var ourChangeCount: Int?

  public func definition() -> ModuleDefinition {
    Name("SecureClipboard")

    AsyncFunction("setSensitiveStringAsync") { (value: String, expiresInSeconds: Double) -> Bool in
      UIPasteboard.general.setItems(
        [[UTType.utf8PlainText.identifier: value]],
        options: [
          .localOnly: true,
          .expirationDate: Date().addingTimeInterval(expiresInSeconds),
        ]
      )
      self.ourChangeCount = UIPasteboard.general.changeCount
      return true
    }.runOnQueue(.main)

    AsyncFunction("clearSensitiveAsync") { () -> Bool in
      guard let ours = self.ourChangeCount else { return false }
      self.ourChangeCount = nil
      guard UIPasteboard.general.changeCount == ours else { return false }
      UIPasteboard.general.items = []
      return true
    }.runOnQueue(.main)
  }
}
