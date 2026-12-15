package com.cellcottage.notebook;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

/** 开机后重排每日提醒（AlarmManager 的闹钟在重启后会清空）。 */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        String a = intent.getAction();
        if (!Intent.ACTION_BOOT_COMPLETED.equals(a) && !"android.intent.action.QUICKBOOT_POWERON".equals(a)) return;
        SharedPreferences p = context.getSharedPreferences(MainActivity.PREFS, Context.MODE_PRIVATE);
        if (!p.getBoolean(MainActivity.KEY_DAILY_ON, false)) return;
        AlarmScheduler.schedule(context,
                p.getInt(MainActivity.KEY_DAILY_H, 9),
                p.getInt(MainActivity.KEY_DAILY_M, 30));
    }
}
