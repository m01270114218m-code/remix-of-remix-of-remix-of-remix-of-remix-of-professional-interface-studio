import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.yamanlive.app',
  appName: 'Yaman Live',
  webDir: 'www',
  // Load the bundled web app from native/www instead of a remote preview URL.
  // This keeps the installed APK independent of Cloudflare preview availability.
  // Backend API calls still reach Supabase over HTTPS.
  // Android microphone permission and audio routing stay native in this APK.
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
