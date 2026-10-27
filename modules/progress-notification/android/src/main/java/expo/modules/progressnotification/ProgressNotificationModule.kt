package expo.modules.progressnotification

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val CHANNEL_ID = "vaultlet-progress"
private const val NOTIFICATION_ID = 7341

/**
 * One silent notification for a long job (backup, restore): an ongoing progress bar
 * while it runs, then a short result that opens the app when tapped. The text is the
 * caller's; it never carries vault contents. Without the notification permission
 * (Android 13+) nothing is shown and nothing fails.
 */
class ProgressNotificationModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("ProgressNotification")

    /** Shows or updates the progress bar. `total` 0 shows an indeterminate bar. */
    Function("show") { title: String, text: String, done: Int, total: Int ->
      post(
        builder(title, text)
          .setSmallIcon(android.R.drawable.stat_sys_upload)
          .setOngoing(true)
          .setOnlyAlertOnce(true)
          .setProgress(total.coerceAtLeast(0), done.coerceIn(0, total.coerceAtLeast(0)), total <= 0)
      )
    }

    /** Replaces the progress bar with the result. */
    Function("finish") { title: String, text: String, success: Boolean ->
      post(
        builder(title, text)
          .setSmallIcon(
            if (success) android.R.drawable.stat_sys_upload_done else android.R.drawable.stat_notify_error
          )
          .setAutoCancel(true)
      )
    }

    Function("cancel") {
      NotificationManagerCompat.from(context).cancel(NOTIFICATION_ID)
    }
  }

  private fun builder(title: String, text: String): NotificationCompat.Builder {
    ensureChannel()
    return NotificationCompat.Builder(context, CHANNEL_ID)
      .setContentTitle(title)
      .setContentText(text)
      .setPriority(NotificationCompat.PRIORITY_LOW)
      .setCategory(NotificationCompat.CATEGORY_PROGRESS)
      .setSilent(true)
      .setContentIntent(openAppIntent())
  }

  private fun post(builder: NotificationCompat.Builder) {
    val manager = NotificationManagerCompat.from(context)
    if (!manager.areNotificationsEnabled()) return
    try {
      manager.notify(NOTIFICATION_ID, builder.build())
    } catch (_: SecurityException) {
      // Permission revoked between the check and the post.
    }
  }

  private fun openAppIntent(): PendingIntent? {
    val launch = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: return null
    return PendingIntent.getActivity(
      context,
      0,
      launch,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
  }

  private fun ensureChannel() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val manager = context.getSystemService(NotificationManager::class.java) ?: return
    if (manager.getNotificationChannel(CHANNEL_ID) != null) return
    manager.createNotificationChannel(
      NotificationChannel(CHANNEL_ID, "Backups", NotificationManager.IMPORTANCE_LOW).apply {
        description = "Progress while a backup or restore runs"
        setShowBadge(false)
      }
    )
  }
}
