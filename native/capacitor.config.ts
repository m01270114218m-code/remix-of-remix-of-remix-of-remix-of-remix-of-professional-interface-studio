import type { CapacitorConfig } from '@capacitor/cli';

const previewUrl = 'https://e0f3b339.voice-rooms-integration-preview.pages.dev';

const config: CapacitorConfig = {
  appId: 'com.yamanlive.app',
  appName: 'Yaman Live',
  webDir: 'www',
  // Load the published preview as the live app UI. Native Android plugins
  // (microphone permissions and audio routing) remain packaged in the APK.
  server: {
    url: previewUrl,
    errorPath: 'error.html',
    cleartext: false,
    allowNavigation: [
      'e0f3b339.voice-rooms-integration-preview.pages.dev',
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
