import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  browserLocalPersistence,
  browserPopupRedirectResolver,
  browserSessionPersistence,
  getAuth,
  getRedirectResult,
  inMemoryPersistence,
  indexedDBLocalPersistence,
  initializeAuth,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_AUTH_SETTINGS_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/settings`;
export const GOOGLE_OAUTH_CLIENT_ID =
  typeof (firebaseConfig as { oAuthClientId?: unknown }).oAuthClientId === 'string'
    ? ((firebaseConfig as { oAuthClientId: string }).oAuthClientId || '').trim()
    : '';
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

function createResilientAuth(): Auth {
  try {
    return initializeAuth(app, {
      persistence: [
        indexedDBLocalPersistence,
        browserLocalPersistence,
        browserSessionPersistence,
        inMemoryPersistence,
      ],
      popupRedirectResolver: browserPopupRedirectResolver,
    });
  } catch {
    return getAuth(app);
  }
}

export const auth = createResilientAuth();

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Pre-warm Firebase Auth's gapi/handler iframe early so signInWithPopup executes window.open synchronously inside click gesture
export function prewarmGoogleAuth(): void {
  if (typeof window === 'undefined') return;
  void getRedirectResult(auth, browserPopupRedirectResolver).catch(() => null);
}

prewarmGoogleAuth();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

interface GoogleAccountsIdApi {
  initialize: (config: {
    client_id: string;
    callback: (response: { credential?: string }) => void;
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
    itp_support?: boolean;
    use_fedcm_for_prompt?: boolean;
  }) => void;
  prompt: () => void;
  disableAutoSelect?: () => void;
  cancel?: () => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsIdApi;
      };
    };
  }
}

let gsiLoadPromise: Promise<boolean> | null = null;
let gsiInitialized = false;

function loadGoogleGsiScript(): Promise<boolean> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(false);
  }
  if (window.google?.accounts?.id) return Promise.resolve(true);
  if (gsiLoadPromise) return gsiLoadPromise;

  gsiLoadPromise = new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]',
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.google?.accounts?.id)), {
        once: true,
      });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(Boolean(window.google?.accounts?.id));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });

  return gsiLoadPromise;
}

/**
 * Prompts Google One Tap (with Chrome auto_select) when user has an active Google session in Chrome.
 * Silently no-ops if already signed in or if origin/script is unavailable.
 */
export async function promptGoogleOneTap(): Promise<void> {
  if (typeof window === 'undefined' || !GOOGLE_OAUTH_CLIENT_ID || auth.currentUser) return;
  try {
    const loaded = await loadGoogleGsiScript();
    const gsi = window.google?.accounts?.id;
    if (!loaded || !gsi || auth.currentUser) return;

    if (!gsiInitialized) {
      gsiInitialized = true;
      let isTopWindow = false;
      try {
        isTopWindow = window.self === window.top;
      } catch {
        isTopWindow = false;
      }
      gsi.initialize({
        client_id: GOOGLE_OAUTH_CLIENT_ID,
        auto_select: true,
        cancel_on_tap_outside: false,
        itp_support: true,
        use_fedcm_for_prompt: isTopWindow,
        callback: (response) => {
          if (!response?.credential || auth.currentUser) return;
          const cred = GoogleAuthProvider.credential(response.credential);
          void signInWithCredential(auth, cred).catch((err) => {
            console.error('Google One Tap signInWithCredential failed:', err);
          });
        },
      });
    }

    gsi.prompt();
  } catch {
    // Ignore One Tap errors when origin is restricted or blocked
  }
}

export async function signInWithGoogleAccount(): Promise<User> {
  const credential = await signInWithPopup(auth, googleProvider, browserPopupRedirectResolver);
  return credential.user;
}

export async function signOutGoogleAccount(): Promise<void> {
  try {
    window.google?.accounts?.id?.disableAutoSelect?.();
    window.google?.accounts?.id?.cancel?.();
  } catch {
    // ignore GSI errors on sign out
  }
  await signOut(auth);
}

export function subscribeToAuthState(
  callback: (user: User | null) => void,
  onError?: (error: Error) => void,
): () => void {
  return onAuthStateChanged(auth, callback, onError);
}
