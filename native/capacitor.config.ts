import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.yamanlive.app',
  appName: 'Yaman Live',
  webDir: 'www',
  // The complete Yaman Live web bundle is packaged in native/www.
  // No preview or hosted app origin is used as the WebView entry point.
  server: {
    errorPath: 'error.html',
    cleartext: false,
    allowNavigation: ['*.supabase.co'],
  },
  android: {
    allowMixedContent: false,
  },
  ios: {
    contentInset: 'automatic',
    allowsLinkPreview: false,
  },
};

export default config;
