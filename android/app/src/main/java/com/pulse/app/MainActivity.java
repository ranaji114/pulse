package com.pulse.app;

import android.media.AudioManager;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private AudioManager audioManager;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        audioManager = (AudioManager) getSystemService(AUDIO_SERVICE);

        if (getBridge() != null && getBridge().getWebView() != null) {
            // Calls must start playing without an extra tap.
            getBridge().getWebView().getSettings().setMediaPlaybackRequiresUserGesture(false);
            getBridge().getWebView().addJavascriptInterface(new PulseAudioBridge(), "PulseAudio");
        }
    }

    // Speaker / earpiece routing for WebRTC calls. JavaScript cannot change the
    // Android audio route, so the call screen calls these methods.
    public class PulseAudioBridge {
        @JavascriptInterface
        public void setSpeaker(boolean on) {
            if (audioManager == null) return;
            audioManager.setMode(AudioManager.MODE_IN_COMMUNICATION);
            audioManager.setSpeakerphoneOn(on);
        }

        @JavascriptInterface
        public void resetAudio() {
            if (audioManager == null) return;
            audioManager.setSpeakerphoneOn(false);
            audioManager.setMode(AudioManager.MODE_NORMAL);
        }
    }
}
