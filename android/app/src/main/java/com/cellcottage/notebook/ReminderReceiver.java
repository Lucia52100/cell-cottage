package com.cellcottage.notebook;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

/** 收到每日闹钟：发一条摘要通知，并把下一次排到明天同一时刻。 */
public class ReminderReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        SharedPreferences p = context.getSharedPreferences(MainActivity.PREFS, Context.MODE_PRIVATE);
        boolean on = p.getBoolean(MainActivity.KEY_DAILY_ON, false);
        if (!on) return;
        int h = p.getInt(MainActivity.KEY_DAILY_H, 9);
        int m = p.getInt(MainActivity.KEY_DAILY_M, 30);
        Notify.ensureChannels(context);
        Notify.postDaily(context);
        AlarmScheduler.schedule(context, h, m);
    }
}
