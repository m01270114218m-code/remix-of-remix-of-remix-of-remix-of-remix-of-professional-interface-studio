import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.yamanlive.app',
  appName: 'Yaman Live',
  webDir: 'www',
  server: {
    // Keep the existing web application and its backend untouched.
    // Production builds load the same deployed Yaman Live application.
    url: 'https://voice-rooms-integration-preview.pages.dev',
    cleartext: false,
    allowNavigation: ['voice-rooms-integration-preview.pages.dev', '*.supabase.co'],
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
