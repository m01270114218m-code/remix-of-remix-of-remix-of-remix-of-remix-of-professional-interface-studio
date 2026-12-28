import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.yamanlive.app',
  appName: 'Yaman Live',
  webDir: 'www',
  // Start from the bundled local bootstrap screen. It checks connectivity before
  // navigating to the hosted app, so an offline launch never exposes a WebView URL.
  // Keep the hosted app inside the Capacitor WebView instead of opening a browser.
  server: {
    cleartext: false,
    allowNavigation: [
      'yaman-live-native-packaging.voice-rooms-integration-preview.pages.dev',
      'voice-rooms-integration-preview.pages.dev',
      '*.supabase.co',
    ],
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
