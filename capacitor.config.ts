import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.pulse.app',
  appName: 'Pulse',
  webDir: 'public',
  // The app backend is hosted; the APK loads it inside a native WebView.
  server: {
    url: 'https://hitachi-shadow-slightly-cordless.trycloudflare.com',
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
