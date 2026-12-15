package com.cellcottage.notebook;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;

/** 通知：每日摘要 + 常驻的“今天该做什么”提示。 */
final class Notify {
    static final String CH_DAILY = "daily";
    static final String CH_STATUS = "status";

    private Notify() {}

    static void ensureChannels(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        NotificationChannel daily = new NotificationChannel(CH_DAILY, "每日手账提醒", NotificationManager.IMPORTANCE_DEFAULT);
        daily.setDescription("每天一条，提醒你看一眼今天的细胞安排");
        daily.setShowBadge(true);
        nm.createNotificationChannel(daily);

        NotificationChannel status = new NotificationChannel(CH_STATUS, "今日待办", NotificationManager.IMPORTANCE_LOW);
        status.setDescription("常驻通知，显示今天到期的提醒数量");
        status.setShowBadge(false);
        nm.createNotificationChannel(status);
    }

    static boolean canNotify(Context c) {
        if (Build.VERSION.SDK_INT >= 33) {
            return c.checkSelfPermission("android.permission.POST_NOTIFICATIONS") == PackageManager.PERMISSION_GRANTED;
        }
        return true;
    }

    private static PendingIntent openApp(Context c) {
        Intent i = new Intent(c, MainActivity.class);
        i.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(c, 0, i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static Notification.Builder base(Context c, String channel) {
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) b = new Notification.Builder(c, channel);
        else b = new Notification.Builder(c);
        b.setSmallIcon(android.R.drawable.ic_dialog_info)
                .setContentIntent(openApp(c))
                .setAutoCancel(true);
        return b;
    }

    static void postDaily(Context c) {
        if (!canNotify(c)) return;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        Notification n = base(c, CH_DAILY)
                .setContentTitle("今天的细胞手账")
                .setContentText("打开看看今天有没有该换液、该观察的培养物。")
                .setStyle(new Notification.BigTextStyle()
                        .bigText("打开看看今天有没有该换液、该观察的培养物。\n提醒只是按你上次的操作和间隔排的，不替代你的判断。"))
                .build();
        nm.notify(1, n);
    }

    static void postHint(Context c, String text) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (text == null || text.trim().isEmpty()) { nm.cancel(2); return; }
        if (!canNotify(c)) return;
        Notification n = base(c, CH_STATUS)
                .setContentTitle("细胞小屋 · 今天")
                .setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text))
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setAutoCancel(false)
                .build();
        nm.notify(2, n);
    }
}
