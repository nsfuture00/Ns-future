import { deleteApp, getApp, getApps, initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  signOut,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';

/**
 * ============================================================================
 * FIREBASE CONFIGURATION
 * AI Studio provisions `firebase-applet-config.json` automatically.
 * If migrating to your own external Firebase project, replace the values in
 * `firebase-applet-config.json` with your Firebase web app config keys.
 * ============================================================================
 */
const app = getApps().some((a) => a.name === '[DEFAULT]')
  ? getApp()
  : initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
export const FIREBASE_AUTH_PROVIDERS_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`;

// Startup Firestore connection check
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration. Firestore client is offline.');
    }
  }
}
void testConnection();

/**
 * Creates a Firebase Auth email/password user using an isolated secondary App
 * instance so the currently logged-in Admin does NOT get signed out.
 */
export async function createAccountWithoutSwitchingSession(
  email: string,
  password: string
): Promise<string> {
  const secondaryName = `nsfp-provisioner-${Date.now()}`;
  const secondaryApp = initializeApp(firebaseConfig, secondaryName);
  const secondaryAuth = getAuth(secondaryApp);
  try {
    const credential = await createUserWithEmailAndPassword(secondaryAuth, email, password);
    const createdUid = credential.user.uid;
    await signOut(secondaryAuth);
    return createdUid;
  } finally {
    await deleteApp(secondaryApp).catch(() => undefined);
  }
}
