# Yaman Live — Native packaging

This folder is an isolated Capacitor wrapper. It does not modify the existing React app, its UI, Supabase schema, or web assets.

## App identity
- Display name: Yaman Live
- Android/iOS bundle identifier: com.yamanlive.app
- The complete frontend is bundled into the APK under `native/www`; the APK does not use a preview URL as its app entry point.

Before store submission, confirm that the Pages origin above is the intended production host and that the bundle identifier is available/owned by the publisher.

## Local setup
```sh
cd native
npm install
npx cap add android
npx cap add ios
npx cap sync
```

Android requires Android Studio + Android SDK. iOS requires macOS + Xcode.

## Build
- Android test APK: `cd native/android && ./gradlew assembleDebug`
- Android Play Store bundle: configure a release signing key, then run `./gradlew bundleRelease`.
- iOS: open `native/ios/App/App.xcworkspace` in Xcode, set the Apple Developer Team, signing certificate and provisioning profile, then Archive and Distribute to App Store Connect.

## Required release secrets
Never commit signing keys, passwords, Apple certificates, provisioning profiles, or service-role keys.
For Android CI, configure:
- ANDROID_KEYSTORE_BASE64
- ANDROID_KEY_ALIAS
- ANDROID_KEYSTORE_PASSWORD
- ANDROID_KEY_PASSWORD

For iOS distribution, configure an Apple Developer Team, App Store Connect API credentials, distribution certificate and provisioning profile in the signing pipeline.

## Security model and limitations
- HTTPS only; no cleartext traffic.
- Production app/backend secrets must remain server-side. A mobile binary cannot safely contain a Supabase service-role key or other privileged secret.
- Use Supabase RLS and authenticated server-side authorization for all sensitive actions.
- Native secure storage should hold refresh/session credentials; do not persist passwords.
- Android release builds should enable R8 minification/resource shrinking and be signed.
- iOS release builds should use App Store signing and standard platform hardening.
- Client-side assets needed to render the UI can always be extracted by a sufficiently capable device owner. Obfuscation and packaging raise the effort but cannot make client assets impossible to inspect.
- The Android package embeds the built frontend locally inside the APK, so startup and navigation do not depend on a hosted preview URL. Live rooms, messages, account data, games, and Supabase Storage content still require an internet connection to reach their backend. Review Apple/Google store policies for minimum native functionality and user-generated-content requirements before submission.
