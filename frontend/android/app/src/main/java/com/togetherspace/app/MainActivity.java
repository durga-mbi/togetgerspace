package com.togetherspace.app;

import android.graphics.Color;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.activity.SystemBarStyle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(
            this,
            SystemBarStyle.light(Color.parseColor("#FFFFFF"), Color.parseColor("#FFFFFF")),
            SystemBarStyle.light(Color.parseColor("#FBFAF8"), Color.parseColor("#FBFAF8"))
        );
    }
}
