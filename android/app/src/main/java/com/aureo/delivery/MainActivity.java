package com.aureo.delivery;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.auth.FirebaseAuth;

import org.json.JSONObject;

public class MainActivity extends Activity {
    private static final int LOCATION_REQUEST = 41;
    private static final int TRACKING_PERMISSION_REQUEST = 42;
    private GeolocationPermissions.Callback geoCallback;
    private String geoOrigin;
    private WebView webView;
    private String pendingOrderId;
    private String pendingTrackingToken;

    private void initializeFirebase() {
        if (FirebaseApp.getApps(this).isEmpty()) {
            FirebaseOptions options = new FirebaseOptions.Builder()
                .setApplicationId("1:84589951409:web:d9671cdb32b98c5c23e590")
                .setApiKey("AIzaSyAzSpzq9gFQBKZ3vmPo5oGduZTnLjo5dIk")
                .setProjectId("aureo-staging-52143")
                .setStorageBucket("aureo-staging-52143.firebasestorage.app")
                .build();
            FirebaseApp.initializeApp(this, options);
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        initializeFirebase();

        webView = new WebView(this);
        setContentView(webView);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setGeolocationEnabled(true);
        settings.setLoadsImagesAutomatically(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setMediaPlaybackRequiresUserGesture(true);
        webView.addJavascriptInterface(new AureoBridge(), "AndroidAureo");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                Uri uri = Uri.parse(url);
                String host = uri.getHost() == null ? "" : uri.getHost();
                if (host.equals("aureo-staging.pages.dev") ||
                    host.equals("aureo-delivery-staging.villarruel449.workers.dev") ||
                    host.endsWith(".google.com") || host.equals("maps.google.com") ||
                    host.endsWith(".firebaseapp.com") || host.endsWith(".googleapis.com") ||
                    host.equals("www.gstatic.com") || host.equals("fonts.googleapis.com") ||
                    host.equals("fonts.gstatic.com")) {
                    return false;
                }
                if ("https".equals(uri.getScheme())) {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                    return true;
                }
                return true;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                geoOrigin = origin;
                geoCallback = callback;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M &&
                    checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED &&
                    checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(new String[] {
                        Manifest.permission.ACCESS_FINE_LOCATION,
                        Manifest.permission.ACCESS_COARSE_LOCATION
                    }, LOCATION_REQUEST);
                } else {
                    callback.invoke(origin, true, false);
                }
            }
        });

        webView.loadUrl("https://aureo-staging.pages.dev/");
    }

    private void startPendingTracking() {
        if (pendingOrderId == null || pendingTrackingToken == null) return;
        Intent intent = new Intent(this, DeliveryLocationService.class);
        intent.setAction(DeliveryLocationService.ACTION_START);
        intent.putExtra(DeliveryLocationService.EXTRA_ORDER_ID, pendingOrderId);
        intent.putExtra(DeliveryLocationService.EXTRA_TRACKING_TOKEN, pendingTrackingToken);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) startForegroundService(intent);
        else startService(intent);
        notifyPage("onNativeTrackingResult", true, "Seguimiento GPS iniciado");
        pendingOrderId = null;
        pendingTrackingToken = null;
    }

    private void notifyPage(String callback, boolean ok, String message) {
        if (webView == null) return;
        String script = "window." + callback + "(" + ok + "," + JSONObject.quote(message) + ");";
        runOnUiThread(() -> webView.evaluateJavascript(script, null));
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == LOCATION_REQUEST && geoCallback != null) {
            boolean granted = false;
            for (int result : grantResults) if (result == PackageManager.PERMISSION_GRANTED) granted = true;
            geoCallback.invoke(geoOrigin, granted, false);
            geoCallback = null;
            geoOrigin = null;
        } else if (requestCode == TRACKING_PERMISSION_REQUEST) {
            boolean locationGranted =
                checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED ||
                checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
            if (locationGranted) startPendingTracking();
            else notifyPage("onNativeTrackingResult", false, "Tenés que permitir la ubicación para iniciar el reparto.");
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    private class AureoBridge {
        @JavascriptInterface
        public void login(String email, String password) {
            FirebaseAuth.getInstance().signInWithEmailAndPassword(email, password)
                .addOnCompleteListener(task -> {
                    boolean success = task.isSuccessful();
                    String message = success ? "Acceso nativo autorizado" :
                        (task.getException() == null ? "No se pudo autenticar el servicio GPS" : task.getException().getLocalizedMessage());
                    notifyPage("onNativeAuthResult", success, message == null ? "Error de autenticación" : message);
                });
        }

        @JavascriptInterface
        public void logout() {
            Intent stop = new Intent(MainActivity.this, DeliveryLocationService.class);
            stop.setAction(DeliveryLocationService.ACTION_STOP);
            startService(stop);
            FirebaseAuth.getInstance().signOut();
        }

        @JavascriptInterface
        public void startDelivery(String orderId, String trackingToken) {
            runOnUiThread(() -> {
                if (FirebaseAuth.getInstance().getCurrentUser() == null) {
                    notifyPage("onNativeTrackingResult", false, "Volvé a iniciar sesión para activar el GPS.");
                    return;
                }
                pendingOrderId = orderId;
                pendingTrackingToken = trackingToken;
                boolean locationGranted =
                    checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED ||
                    checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
                if (!locationGranted) {
                    requestPermissions(new String[] {
                        Manifest.permission.ACCESS_FINE_LOCATION,
                        Manifest.permission.ACCESS_COARSE_LOCATION
                    }, TRACKING_PERMISSION_REQUEST);
                    return;
                }
                if (Build.VERSION.SDK_INT >= 33 &&
                    checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, TRACKING_PERMISSION_REQUEST);
                    return;
                }
                startPendingTracking();
            });
        }

        @JavascriptInterface
        public void stopDelivery() {
            Intent stop = new Intent(MainActivity.this, DeliveryLocationService.class);
            stop.setAction(DeliveryLocationService.ACTION_STOP);
            startService(stop);
        }
    }
}
