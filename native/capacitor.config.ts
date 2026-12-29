import type { CapacitorConfig } from '@capacitor/cli';

const previewUrl = 'https://yaman-live-native-packaging.voice-rooms-integration-preview.pages.dev';

const config: CapacitorConfig = {
  appId: 'com.yamanlive.app',
  appName: 'Yaman Live',
  webDir: 'www',
  // Follow the stable Cloudflare preview branch so new published previews
  // update the app UI without reinstalling the APK.
  // Android microphone permission and audio routing stay native in this APK.
  server: {
    url: previewUrl,
    errorPath: 'error.html',
    cleartext: false,
    allowNavigation: [
      'yaman-live-native-packaging.voice-rooms-integration-preview.pages.dev',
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
