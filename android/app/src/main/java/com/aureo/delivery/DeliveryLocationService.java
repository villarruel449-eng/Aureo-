package com.aureo.delivery;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.os.Build;
import android.os.IBinder;
import android.os.Looper;

import androidx.annotation.Nullable;

import com.google.android.gms.location.FusedLocationProviderClient;
import com.google.android.gms.location.LocationCallback;
import com.google.android.gms.location.LocationRequest;
import com.google.android.gms.location.LocationResult;
import com.google.android.gms.location.LocationServices;
import com.google.android.gms.location.Priority;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.firestore.FirebaseFirestore;

import java.util.HashMap;
import java.util.Map;

public class DeliveryLocationService extends Service {
    public static final String ACTION_START = "com.aureo.delivery.START_LOCATION";
    public static final String ACTION_STOP = "com.aureo.delivery.STOP_LOCATION";
    public static final String EXTRA_ORDER_ID = "order_id";
    public static final String EXTRA_TRACKING_TOKEN = "tracking_token";
    private static final String CHANNEL_ID = "aureo_delivery_location";
    private static final int NOTIFICATION_ID = 7401;
    private static final String PREFS = "aureo_active_delivery";

    private FusedLocationProviderClient locationClient;
    private LocationCallback locationCallback;
    private FirebaseFirestore db;
    private String orderId;
    private String trackingToken;
    private String driverUid;
    private boolean requestingUpdates = false;

    @Override
    public void onCreate() {
        super.onCreate();
        db = FirebaseFirestore.getInstance();
        locationClient = LocationServices.getFusedLocationProviderClient(this);
        createNotificationChannel();
        locationCallback = new LocationCallback() {
            @Override
            public void onLocationResult(LocationResult result) {
                if (result == null || result.getLastLocation() == null) return;
                publishLocation(result.getLastLocation());
            }
        };
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_STOP.equals(intent.getAction())) {
            stopTracking();
            return START_NOT_STICKY;
        }
        if (intent != null && ACTION_START.equals(intent.getAction())) {
            orderId = intent.getStringExtra(EXTRA_ORDER_ID);
            trackingToken = intent.getStringExtra(EXTRA_TRACKING_TOKEN);
        } else if (orderId == null) {
            orderId = getSharedPreferences(PREFS, MODE_PRIVATE).getString(EXTRA_ORDER_ID, null);
            trackingToken = getSharedPreferences(PREFS, MODE_PRIVATE).getString(EXTRA_TRACKING_TOKEN, null);
        }
        if (orderId == null || trackingToken == null) {
            stopSelf();
            return START_NOT_STICKY;
        }
        Notification notification = buildNotification();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
        } else {
            startForeground(NOTIFICATION_ID, notification);
        }
        validateAssignmentAndStart();
        return START_STICKY;
    }

    private void validateAssignmentAndStart() {
        if (requestingUpdates) return;
        if (FirebaseAuth.getInstance().getCurrentUser() == null) {
            stopTracking();
            return;
        }
        driverUid = FirebaseAuth.getInstance().getCurrentUser().getUid();
        db.collection("repartidores").document(driverUid).get().addOnSuccessListener(driver -> {
            if (!driver.exists() || !Boolean.TRUE.equals(driver.getBoolean("activo"))) {
                stopTracking();
                return;
            }
            db.collection("pedidos").document(orderId).get().addOnSuccessListener(order -> {
                if (!order.exists() || !driverUid.equals(order.getString("repartidorUid")) ||
                    !trackingToken.equals(order.getString("trackingToken"))) {
                    stopTracking();
                    return;
                }
                db.collection("seguimientos").document(trackingToken).get().addOnSuccessListener(track -> {
                    if (!track.exists() || !orderId.equals(track.getString("pedidoId"))) {
                        stopTracking();
                        return;
                    }
                    Map<String, Object> orderUpdate = new HashMap<>();
                    orderUpdate.put("estado", "en_camino");
                    orderUpdate.put("salidaMs", System.currentTimeMillis());
                    Map<String, Object> trackingUpdate = new HashMap<>();
                    trackingUpdate.put("estado", "en_camino");
                    db.collection("pedidos").document(orderId).update(orderUpdate)
                        .addOnSuccessListener(unused -> db.collection("seguimientos").document(trackingToken)
                            .update(trackingUpdate).addOnSuccessListener(done -> beginLocationUpdates())
                            .addOnFailureListener(error -> stopTracking()))
                        .addOnFailureListener(error -> stopTracking());
                }).addOnFailureListener(error -> stopTracking());
            }).addOnFailureListener(error -> stopTracking());
        }).addOnFailureListener(error -> stopTracking());
    }

    private void beginLocationUpdates() {
        if (requestingUpdates) return;
        try {
            LocationRequest request = new LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, 10000L)
                .setMinUpdateIntervalMillis(5000L)
                .setMinUpdateDistanceMeters(8f)
                .build();
            locationClient.requestLocationUpdates(request, locationCallback, Looper.getMainLooper())
                .addOnSuccessListener(unused -> {
                    requestingUpdates = true;
                    getSharedPreferences(PREFS, MODE_PRIVATE).edit()
                        .putString(EXTRA_ORDER_ID, orderId)
                        .putString(EXTRA_TRACKING_TOKEN, trackingToken)
                        .apply();
                })
                .addOnFailureListener(error -> stopTracking());
        } catch (SecurityException error) {
            stopTracking();
        }
    }

    private void publishLocation(Location location) {
        if (orderId == null || trackingToken == null || driverUid == null) return;
        Map<String, Object> values = new HashMap<>();
        values.put("deliveryLat", location.getLatitude());
        values.put("deliveryLng", location.getLongitude());
        values.put("deliveryTs", System.currentTimeMillis());
        db.collection("pedidos").document(orderId).update(values);
        db.collection("seguimientos").document(trackingToken).update(values);
    }

    private Notification buildNotification() {
        Intent open = new Intent(this, MainActivity.class);
        PendingIntent pending = PendingIntent.getActivity(this, 0, open,
            PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0));
        Notification.Builder builder = Build.VERSION.SDK_INT >= 26
            ? new Notification.Builder(this, CHANNEL_ID)
            : new Notification.Builder(this);
        return builder.setSmallIcon(android.R.drawable.ic_menu_mylocation)
            .setContentTitle("AUREO · Reparto activo")
            .setContentText("Compartiendo tu ubicación para este pedido.")
            .setContentIntent(pending)
            .setOngoing(true)
            .setCategory(Notification.CATEGORY_SERVICE)
            .build();
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(CHANNEL_ID,
                "Seguimiento de reparto AUREO", NotificationManager.IMPORTANCE_LOW);
            channel.setDescription("Ubicación compartida durante una entrega.");
            NotificationManager manager = getSystemService(NotificationManager.class);
            manager.createNotificationChannel(channel);
        }
    }

    private void stopTracking() {
        if (locationClient != null && locationCallback != null) locationClient.removeLocationUpdates(locationCallback);
        requestingUpdates = false;
        getSharedPreferences(PREFS, MODE_PRIVATE).edit().clear().apply();
        stopForeground(true);
        stopSelf();
    }

    @Override
    public void onDestroy() {
        if (locationClient != null && locationCallback != null) locationClient.removeLocationUpdates(locationCallback);
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
