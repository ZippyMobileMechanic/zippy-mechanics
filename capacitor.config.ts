import type { CapacitorConfig } from "@capacitor/cli";

const serverUrl = process.env.CAPACITOR_SERVER_URL?.trim() ?? "";

const config: CapacitorConfig = {
  appId: "com.zippymechanics.app",
  appName: "Zippy Mechanics",
  webDir: "mobile/www",
  server: {
    ...(serverUrl
      ? {
          url: serverUrl,
          cleartext: serverUrl.startsWith("http://"),
        }
      : {}),
    androidScheme: "https",
    allowNavigation: ["*"],
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1400,
      backgroundColor: "#fff6ee",
      showSpinner: false,
      androidSplashResourceName: "splash",
    },
    PushNotifications: {
      presentationOptions: ["badge", "sound", "alert"],
    },
    StatusBar: {
      style: "LIGHT",
      backgroundColor: "#fff6ee",
    },
  },
  ios: {
    contentInset: "automatic",
    scheme: "Zippy Mechanics",
  },
  android: {
    allowMixedContent: true,
  },
};

export default config;
