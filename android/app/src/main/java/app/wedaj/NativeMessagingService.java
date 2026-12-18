package app.wedaj;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

public class NativeMessagingService extends FirebaseMessagingService {
    private static final String CHANNEL = "wedaj";

    @Override public void onNewToken(String token) {
        getSharedPreferences("wedaj_native", MODE_PRIVATE).edit().putString("push_token", token).apply();
    }

    @Override public void onMessageReceived(RemoteMessage message) {
        String title = message.getNotification() == null ? "Wedaj" : message.getNotification().getTitle();
        String body = message.getNotification() == null ? "You have a new update." : message.getNotification().getBody();
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager == null) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) manager.createNotificationChannel(new NotificationChannel(CHANNEL, "Wedaj updates", NotificationManager.IMPORTANCE_HIGH));
        Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pending = PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        manager.notify((int) System.currentTimeMillis(), new NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.mipmap.ic_launcher).setContentTitle(title == null ? "Wedaj" : title)
            .setContentText(body == null ? "You have a new update." : body).setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setContentIntent(pending).setAutoCancel(true).setPriority(NotificationCompat.PRIORITY_HIGH).build());
    }
}
