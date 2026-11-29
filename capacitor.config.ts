import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.etienne.darija',
  appName: 'Darija Companion',
  webDir: 'dist',
  backgroundColor: '#F3F5F4',
  android: {
    // No http:// content, no remote debugging in release builds.
    allowMixedContent: false,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    Keyboard: { resize: 'body' as never, resizeOnFullScreen: true },
    SplashScreen: { launchShowDuration: 0, backgroundColor: '#F3F5F4', showSpinner: false },
    StatusBar: { overlaysWebView: false, style: 'LIGHT', backgroundColor: '#F3F5F4' },
  },
};

export default config;
