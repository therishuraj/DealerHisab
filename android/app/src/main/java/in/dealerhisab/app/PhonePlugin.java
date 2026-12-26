package in.dealerhisab.app;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.database.Cursor;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.LayerDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.view.View;
import android.view.Window;
import androidx.activity.result.ActivityResult;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Used by lib/phone.ts: how the app was started, saving a CSV, and the colours of the phone's own strips. Needs no permission. */
@CapacitorPlugin(name = "Phone")
public class PhonePlugin extends Plugin {

    // The last colours, kept for the next start so the strips are right before the page is loaded.
    private static final String LOOK = "look";

    @Override
    public void load() {
        colourStripsLater();
    }

    @Override
    protected void handleOnConfigurationChanged(Configuration newConfig) {
        super.handleOnConfigurationChanged(newConfig);
        colourStripsLater(); // Capacitor's own SystemBars sets its colours again here
    }

    @PluginMethod
    public void setStrips(PluginCall call) {
        try {
            look().edit()
                .putInt("top", Color.parseColor(call.getString("top", "")))
                .putInt("page", Color.parseColor(call.getString("page", "")))
                .putBoolean("night", Boolean.TRUE.equals(call.getBoolean("night", false)))
                .apply();
        } catch (IllegalArgumentException e) {
            call.reject("Not a colour", e);
            return;
        }
        colourStripsLater();
        call.resolve();
    }

    private SharedPreferences look() {
        return getContext().getSharedPreferences(LOOK, Context.MODE_PRIVATE);
    }

    private void colourStripsLater() {
        getActivity().getWindow().getDecorView().post(this::colourStrips);
    }

    @SuppressWarnings("deprecation") // setStatusBarColor: still needed before Android 15
    private void colourStrips() {
        int top = look().getInt("top", Color.parseColor("#0a5163"));
        int page = look().getInt("page", Color.parseColor("#faf6ee"));
        boolean night = look().getBoolean("night", false);
        Window window = getActivity().getWindow();
        View decor = window.getDecorView();
        window.setStatusBarColor(top);
        // Android 7 cannot show dark buttons on a light strip, so its bottom strip stays black.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) window.setNavigationBarColor(page);
        // From Android 15 the strips are see-through: what shows is the window behind the page.
        LayerDrawable behind = new LayerDrawable(new Drawable[] { new ColorDrawable(top), new ColorDrawable(page) });
        behind.setLayerInset(1, 0, decor.getHeight() / 2, 0, 0);
        decor.setBackground(behind);
        WindowInsetsControllerCompat icons = WindowCompat.getInsetsController(window, decor);
        icons.setAppearanceLightStatusBars(false);
        icons.setAppearanceLightNavigationBars(!night);
    }

    @PluginMethod
    public void startInfo(PluginCall call) {
        JSObject r = new JSObject();
        r.put("restored", ((MainActivity) getActivity()).restored);
        call.resolve(r);
    }

    /** Android 10 and newer: straight into Download. Older phones: Android asks where to save. */
    @PluginMethod
    public void saveFile(PluginCall call) {
        String name = call.getString("name");
        String text = call.getString("text");
        if (name == null || text == null) {
            call.reject("name and text are needed");
            return;
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            Intent ask = new Intent(Intent.ACTION_CREATE_DOCUMENT);
            ask.addCategory(Intent.CATEGORY_OPENABLE);
            ask.setType("text/csv");
            ask.putExtra(Intent.EXTRA_TITLE, name);
            startActivityForResult(call, ask, "placeChosen");
            return;
        }
        ContentResolver files = getContext().getContentResolver();
        ContentValues v = new ContentValues();
        v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
        v.put(MediaStore.MediaColumns.MIME_TYPE, "text/csv");
        v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
        Uri uri = null;
        try {
            uri = files.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
            write(uri, text);
            done(call, true, savedName(uri, name));
        } catch (Exception e) {
            if (uri != null) files.delete(uri, null, null); // no half-written file
            call.reject("Could not save the file", e);
        }
    }

    @ActivityCallback
    private void placeChosen(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri uri = result.getData() == null ? null : result.getData().getData();
        if (result.getResultCode() != Activity.RESULT_OK || uri == null) {
            done(call, false, "");
            return;
        }
        try {
            write(uri, call.getString("text", ""));
            done(call, true, savedName(uri, call.getString("name", "")));
        } catch (Exception e) {
            call.reject("Could not save the file", e);
        }
    }

    private void write(Uri uri, String text) throws IOException {
        if (uri == null) throw new IOException("Android gave no place for the file");
        try (OutputStream out = getContext().getContentResolver().openOutputStream(uri)) {
            if (out == null) throw new IOException("The file could not be opened");
            out.write(text.getBytes(StandardCharsets.UTF_8));
        }
    }

    /** Android adds (1), (2) … when a file with this name is already there. */
    private String savedName(Uri uri, String asked) {
        String[] want = { MediaStore.MediaColumns.DISPLAY_NAME };
        try (Cursor c = getContext().getContentResolver().query(uri, want, null, null, null)) {
            return c != null && c.moveToFirst() && c.getString(0) != null ? c.getString(0) : asked;
        }
    }

    private void done(PluginCall call, boolean saved, String name) {
        JSObject r = new JSObject();
        r.put("saved", saved);
        r.put("name", name);
        call.resolve(r);
    }
}
