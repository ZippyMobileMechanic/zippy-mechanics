import type { CapacitorConfig } from "@capacitor/cli";

// The native apps load the live Zippy site directly, so the webview's origin is the
// live HTTPS site and the login session cookie (Secure; SameSite=Lax) is first-party.
// Override with CAPACITOR_SERVER_URL for local testing (for example http://10.0.2.2:3000).
export const LIVE_SERVER_URL = "https://zippy-mechanics-z0kv.onrender.com";

const serverUrl = process.env.CAPACITOR_SERVER_URL?.trim().replace(/\/$/, "") || LIVE_SERVER_URL;
const serverHost = new URL(serverUrl).hostname;

const config: CapacitorConfig = {
  appId: "com.zippymechanics.app",
  appName: "Zippy Mechanics",
  webDir: "mobile/www",
  server: {
    url: serverUrl,
    cleartext: serverUrl.startsWith("http://"),
    androidScheme: "https",
    // Keep the live site inside the webview; other links open in the system browser.
    allowNavigation: [serverHost],
    // Shown from the bundled mobile/www if the live site cannot be reached.
    errorPath: "index.html",
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1400,
      backgroundColor: "#0a0a0a",
      showSpinner: false,
      androidSplashResourceName: "splash",
    },
    PushNotifications: {
      presentationOptions: ["badge", "sound", "alert"],
    },
    StatusBar: {
      style: "DARK",
      backgroundColor: "#0a0a0a",
    },
  },
  ios: {
    contentInset: "automatic",
    scheme: "Zippy Mechanics",
    // Persist cookies (the login session) across app launches.
    limitsNavigationsToAppBoundDomains: false,
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
