import { requireOptionalNativeModule } from 'expo-modules-core';

interface ProgressNotificationNativeModule {
  show(title: string, text: string, done: number, total: number): void;
  finish(title: string, text: string, success: boolean): void;
  cancel(): void;
}

// Android only. iOS, Jest and builds made before this module have no native side: the
// calls below then do nothing.
const ProgressNotification =
  requireOptionalNativeModule<ProgressNotificationNativeModule>('ProgressNotification');

/** Shows or updates a silent ongoing progress notification (`total` 0: no bar yet). */
export function showProgressNotification(
  title: string,
  text: string,
  done: number,
  total: number,
): void {
  ProgressNotification?.show(title, text, done, total);
}

/** Replaces the progress notification with a result that opens the app when tapped. */
export function finishProgressNotification(title: string, text: string, success: boolean): void {
  ProgressNotification?.finish(title, text, success);
}

export function cancelProgressNotification(): void {
  ProgressNotification?.cancel();
}
