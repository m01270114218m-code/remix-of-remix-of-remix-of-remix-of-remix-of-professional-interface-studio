import { registerPlugin } from "@capacitor/core";

export interface NativeGoogleAuthPlugin {
  signIn(options: { serverClientId: string }): Promise<{ idToken: string }>;
}

export const NativeGoogleAuth = registerPlugin<NativeGoogleAuthPlugin>("NativeGoogleAuth");
