import { getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import {
  clearIndexedDbPersistence,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  terminate,
} from "firebase/firestore";

const app =
  getApps()[0] ??
  initializeApp({
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  });

export const auth = getAuth(app);

// Offline persistence so check-in keeps working if the school wifi drops.
export const db =
  typeof window === "undefined"
    ? initializeFirestore(app, {})
    : initializeFirestore(app, {
        localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
      });

/**
 * Deletes this device's offline copy of the data (children's details included). Run on sign-out and when the
 * server says this account isn't (or is no longer) staff. Afterwards `db` is unusable: reload the page.
 */
export async function wipeLocalData() {
  await terminate(db);
  await clearIndexedDbPersistence(db);
}
