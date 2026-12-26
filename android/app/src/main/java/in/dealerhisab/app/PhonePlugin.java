package in.dealerhisab.app;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Used by lib/phone.ts: how the app was started, and saving a CSV on the phone. Needs no permission. */
@CapacitorPlugin(name = "Phone")
public class PhonePlugin extends Plugin {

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
