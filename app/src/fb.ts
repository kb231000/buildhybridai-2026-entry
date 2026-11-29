import { initializeApp, type FirebaseApp } from "firebase/app";
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  type AppCheck,
} from "firebase/app-check";

// Firebase web config comes from build-time env (see .env.example).
// App Check runs with the debug provider for this hackathon submission —
// the contest explicitly accepts debug tokens. Disclosed in README.
const firebaseConfig = {
  apiKey: import.meta.env.FIREBASE_API_KEY,
  appId: import.meta.env.FIREBASE_APP_ID,
  projectId: import.meta.env.FIREBASE_PROJECT_ID,
  authDomain: import.meta.env.FIREBASE_AUTH_DOMAIN,
  messagingSenderId: import.meta.env.FIREBASE_MESSAGING_SENDER_ID,
};

declare global {
  interface Window {
    FIREBASE_APPCHECK_DEBUG_TOKEN?: string | boolean;
    __PROBE_LOG__?: string[];
  }
}

let app: FirebaseApp | null = null;
let appCheck: AppCheck | null = null;

export function getFirebaseApp(): FirebaseApp {
  if (!app) {
    app = initializeApp(firebaseConfig);
    // Set the registered debug token string before initializeAppCheck —
    // documented way to use one token across browsers/machines.
    const debugToken = import.meta.env.APP_CHECK_DEBUG_TOKEN;
    if (debugToken) {
      self.FIREBASE_APPCHECK_DEBUG_TOKEN = debugToken;
    }
    appCheck = initializeAppCheck(app, {
      // With self.FIREBASE_APPCHECK_DEBUG_TOKEN set, the SDK uses the debug
      // provider and never contacts reCAPTCHA, but a provider object is still
      // required by initializeAppCheck. The site key is a placeholder.
      provider: new ReCaptchaEnterpriseProvider("debug-provider-placeholder"),
      isTokenAutoRefreshEnabled: false,
    });
  }
  return app;
}

export function getAppCheck(): AppCheck | null {
  getFirebaseApp();
  return appCheck;
}
