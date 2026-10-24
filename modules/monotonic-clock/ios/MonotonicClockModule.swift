import ExpoModulesCore
import Foundation

/// A clock the user can't move: time since boot, sleep included (Darwin's
/// CLOCK_MONOTONIC), plus the boot session id so a reboot can be told apart.
public class MonotonicClockModule: Module {
  public func definition() -> ModuleDefinition {
    Name("MonotonicClock")

    Function("elapsedRealtimeMs") { () -> Double in
      Double(clock_gettime_nsec_np(CLOCK_MONOTONIC)) / 1_000_000
    }

    Function("bootId") { () -> String? in
      var size = 0
      guard sysctlbyname("kern.bootsessionuuid", nil, &size, nil, 0) == 0, size > 0 else {
        return nil
      }
      var buffer = [CChar](repeating: 0, count: size)
      guard sysctlbyname("kern.bootsessionuuid", &buffer, &size, nil, 0) == 0 else {
        return nil
      }
      return String(cString: buffer)
    }
  }
}
