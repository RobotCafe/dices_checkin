import { getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { initializeFirestore } from "firebase/firestore";

const app =
  getApps()[0] ??
  initializeApp({
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  });

export const auth = getAuth(app);

// Online only (decided 2026-11-29: there is always internet at the sites). Firestore's default in-memory cache:
// nothing about children is stored on the device, and it is gone when the tab closes or the page reloads.
export const db = initializeFirestore(app, {});

/**
 * Version 0.2.0 kept an offline copy in the browser (IndexedDB). Delete any that is left on this device.
 * Firestore names its databases "firestore/<app>/<project>/main".
 */
export async function removeOldOfflineCopies() {
  if (typeof indexedDB === "undefined" || !indexedDB.databases) return;
  const dbs = await indexedDB.databases();
  for (const d of dbs) if (d.name?.startsWith("firestore/")) indexedDB.deleteDatabase(d.name);
}
