import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.tadil.app",
  appName: "تعديل - Tadil",
  webDir: "dist",
  server: {
    allowNavigation: ["*"],
    // LAN dev API is plain http://<pc-ip>:4445; https://localhost would block
    // those calls as mixed content. Production builds use an https API anyway.
    androidScheme: "http",
  },
  plugins: {
    // Native HTTP avoids Android WebView CORS / mixed-content quirks that
    // can make axios fail on device while the same URL works in Chrome.
    CapacitorHttp: {
      enabled: true,
    },
    StatusBar: {
      style: "DEFAULT",
      overlaysWebView: false,
    },
    SystemBars: {
      insetsHandling: "css",
    },
    FirebaseMessaging: {
      // While the app is open, iOS plays the sound and the app shows its own
      // banner (see src/push); a second system banner would be noise.
      presentationOptions: ["sound", "badge"],
    },
  },
  experimental: {
    ios: {
      spm: {
        packageOptions: {
          // Avoids a SwiftPM package identity collision with the Firebase SDK.
          "@capacitor-firebase/messaging": { symlink: true },
        },
      },
    },
  },
};

export default config;
