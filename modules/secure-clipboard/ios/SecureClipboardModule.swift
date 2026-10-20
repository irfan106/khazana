import ExpoModulesCore
import UIKit
import UniformTypeIdentifiers

/// Copies a secret local-only (never synced to other devices via Universal Clipboard)
/// with a system-enforced expiry.
public class SecureClipboardModule: Module {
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
      return true
    }.runOnQueue(.main)
  }
}
