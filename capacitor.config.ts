import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.yamanlive.app",
  appName: "Yaman Live",
  webDir: ".output/public",
  android: {
    allowMixedContent: false,
  },
  server: {
    // Intentionally no server.url: the Android app must load bundled local assets.
    cleartext: false,
  },
};

export default config;
