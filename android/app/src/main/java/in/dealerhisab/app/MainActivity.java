package in.dealerhisab.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    /** True when Android closed the app to free memory and now brings it back from recent apps. */
    boolean restored = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        restored = savedInstanceState != null;
        registerPlugin(PhonePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
