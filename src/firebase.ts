import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  reauthenticateWithPopup,
  setPersistence,
  browserLocalPersistence,
  User,
} from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

// Allow optional custom authDomain override via VITE_FIREBASE_AUTH_DOMAIN for first-party /__/auth proxy
const resolvedAuthDomain =
  (typeof import.meta !== 'undefined' &&
    (import.meta as any).env?.VITE_FIREBASE_AUTH_DOMAIN) ||
  firebaseConfig.authDomain;

const resolvedConfig = {
  ...firebaseConfig,
  authDomain: resolvedAuthDomain,
};

// Initialize Firebase, Firestore, and Auth from provisioned project config
const app = initializeApp(resolvedConfig);
export const db = getFirestore(app, (firebaseConfig as any).firestoreDatabaseId);
export const auth = getAuth(app);

// Ensure persistent local browser session so popup and redirect handoffs survive page reloads
setPersistence(auth, browserLocalPersistence).catch((err) => {
  console.warn('Unable to set browserLocalPersistence:', err);
});

// Clean Google Auth Provider with explicit account selection to prevent stale-session loops
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Dedicated Gmail Clinical Dispatch provider (incremental OAuth, used only when opening Gmail Dispatch)
export const gmailGoogleProvider = new GoogleAuthProvider();
gmailGoogleProvider.addScope('https://mail.google.com/');
gmailGoogleProvider.addScope('https://www.googleapis.com/auth/gmail.send');
gmailGoogleProvider.addScope('https://www.googleapis.com/auth/gmail.readonly');
gmailGoogleProvider.addScope('https://www.googleapis.com/auth/gmail.modify');
gmailGoogleProvider.setCustomParameters({ prompt: 'consent select_account' });

// In-memory access token cache (never persisted to localStorage/sessionStorage)
let cachedAccessToken: string | null = null;
let lastAuthError: unknown = null;

export function setCachedAccessToken(token: string | null) {
  cachedAccessToken = token;
}

export function getCachedAccessToken(): string | null {
  return cachedAccessToken;
}

export function getLastAuthError(): unknown {
  return lastAuthError;
}

export function getFirebaseProjectInfo() {
  return {
    projectId: firebaseConfig.projectId,
    authDomain: resolvedAuthDomain,
    currentHost: typeof window !== 'undefined' ? window.location.hostname : '',
  };
}

export interface AuthErrorDetails {
  code: string;
  title: string;
  message: string;
  actionUrl?: string;
  actionLabel?: string;
  domainToAdd?: string;
  canRetryWithRedirect?: boolean;
}

export function formatFirebaseAuthError(error: unknown): AuthErrorDetails {
  const err = error as { code?: string; message?: string } | null;
  const code = err?.code || 'auth/unknown';
  const rawMessage = err?.message || 'Unable to complete Google sign-in.';
  const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';
  const projectId = firebaseConfig.projectId;

  switch (code) {
    case 'auth/unauthorized-domain':
      return {
        code,
        title: 'Deployment Domain Not Authorized in Firebase',
        message: `Your hosted domain (${currentHost}) must be listed under Authorized Domains in Firebase Console before Google Sign-In can complete. Copy the domain below, add it in Firebase Authentication Settings, then retry.`,
        domainToAdd: currentHost,
        actionUrl: `https://console.firebase.google.com/project/${projectId}/authentication/settings`,
        actionLabel: 'Open Firebase Authorized Domains',
        canRetryWithRedirect: false,
      };
    case 'auth/popup-blocked':
      return {
        code,
        title: 'Sign-In Popup Was Blocked',
        message:
          'Your browser blocked the Google Sign-In popup. Allow popups or use Full-Page Redirect Sign-In below.',
        canRetryWithRedirect: true,
      };
    case 'auth/popup-closed-by-user':
      return {
        code,
        title: 'Sign-In Popup Closed Before Finishing',
        message:
          'The Google Sign-In popup closed before returning a session. On some mobile browsers or hosted domains, cross-window privacy rules close popups—use Full-Page Redirect Sign-In below or confirm this domain is in Firebase Authorized Domains.',
        domainToAdd: currentHost && currentHost !== 'localhost' ? currentHost : undefined,
        actionUrl: `https://console.firebase.google.com/project/${projectId}/authentication/settings`,
        actionLabel: 'Verify Authorized Domains',
        canRetryWithRedirect: true,
      };
    case 'auth/cancelled-popup-request':
      return {
        code,
        title: 'Sign-In Already in Progress',
        message:
          'A previous Google Sign-In window was superseded. Complete sign-in in the active window or retry with Full-Page Redirect.',
        canRetryWithRedirect: true,
      };
    case 'auth/operation-not-allowed':
      return {
        code,
        title: 'Google Sign-In Provider Disabled',
        message:
          'Google Sign-In is disabled in Firebase Authentication. Enable the Google provider under Sign-in method in Firebase Console.',
        actionUrl: `https://console.firebase.google.com/project/${projectId}/authentication/providers`,
        actionLabel: 'Enable Google Provider',
      };
    case 'auth/internal-error':
    case 'auth/web-storage-unsupported':
      return {
        code,
        title: 'Browser Storage or Popup Handoff Interrupted',
        message:
          'Browser privacy settings interrupted the popup handoff. Try Full-Page Redirect Sign-In below or verify third-party storage is not blocked.',
        canRetryWithRedirect: true,
      };
    case 'auth/network-request-failed':
      return {
        code,
        title: 'Network Connection Issue',
        message:
          'Could not reach Google Authentication servers. Check your internet connection or browser privacy blockers and try again.',
        canRetryWithRedirect: true,
      };
    default:
      return {
        code,
        title: 'Google Sign-In Error',
        message: `${rawMessage} (${code})`,
        domainToAdd: currentHost && currentHost !== 'localhost' ? currentHost : undefined,
        actionUrl: `https://console.firebase.google.com/project/${projectId}/authentication/settings`,
        actionLabel: 'Check Firebase Auth Settings',
        canRetryWithRedirect: true,
      };
  }
}

export interface GoogleSignInOutcome {
  user: User | null;
  redirected: boolean;
  error: AuthErrorDetails | null;
}

const REDIRECT_FALLBACK_CODES = new Set([
  'auth/popup-blocked',
  'auth/operation-not-supported-in-this-environment',
  'auth/web-storage-unsupported',
]);

/**
 * Completes any pending signInWithRedirect result when the app boots.
 * Prevents redirect loops and recovers Gmail OAuth access tokens if present.
 */
export async function completeRedirectSignIn(): Promise<{
  user: User | null;
  error: AuthErrorDetails | null;
}> {
  try {
    const result = await getRedirectResult(auth);
    if (!result) {
      return { user: null, error: null };
    }
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (credential?.accessToken) {
      cachedAccessToken = credential.accessToken;
    }
    return { user: result.user, error: null };
  } catch (error: any) {
    lastAuthError = error;
    return { user: null, error: formatFirebaseAuthError(error) };
  }
}

/**
 * Initiates Google Sign-In via popup with automatic fallback to full-page redirect
 * when browsers block popups or restrict cross-window openers (common on Vercel / Safari).
 */
export async function signInWithGoogle(): Promise<GoogleSignInOutcome> {
  lastAuthError = null;
  try {
    await setPersistence(auth, browserLocalPersistence).catch(() => {});
    const result = await signInWithPopup(auth, googleProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (credential?.accessToken) {
      cachedAccessToken = credential.accessToken;
    }
    return { user: result.user, redirected: false, error: null };
  } catch (error: any) {
    const code = error?.code || '';

    // Automatically fall back to full-page redirect when popup cannot be opened
    if (REDIRECT_FALLBACK_CODES.has(code)) {
      try {
        await signInWithRedirect(auth, googleProvider);
        return { user: null, redirected: true, error: null };
      } catch (redirectErr: any) {
        lastAuthError = redirectErr;
        return {
          user: null,
          redirected: false,
          error: formatFirebaseAuthError(redirectErr),
        };
      }
    }

    lastAuthError = error;
    console.error('Authentication failed:', error?.code, error?.message);
    return {
      user: null,
      redirected: false,
      error: formatFirebaseAuthError(error),
    };
  }
}

/**
 * Explicit full-page redirect sign-in helper for environments where popup windows
 * are closed by browser privacy policies.
 */
export async function signInWithGoogleRedirect(): Promise<void> {
  lastAuthError = null;
  await setPersistence(auth, browserLocalPersistence).catch(() => {});
  await signInWithRedirect(auth, googleProvider);
}

/**
 * Incremental Gmail authorization for Clinical Dispatch.
 * Falls back cleanly to redirect if popup is blocked.
 */
export async function authorizeGmailWorkspace(): Promise<{
  user: User | null;
  accessToken: string | null;
  redirected?: boolean;
}> {
  await setPersistence(auth, browserLocalPersistence).catch(() => {});
  try {
    const result = auth.currentUser
      ? await reauthenticateWithPopup(auth.currentUser, gmailGoogleProvider)
      : await signInWithPopup(auth, gmailGoogleProvider);

    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw {
        code: 'auth/missing-gmail-token',
        message:
          'Google did not return a Gmail access token. Please approve Gmail access in the consent dialog.',
      };
    }

    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken, redirected: false };
  } catch (error: any) {
    if (REDIRECT_FALLBACK_CODES.has(error?.code || '')) {
      await signInWithRedirect(auth, gmailGoogleProvider);
      return { user: null, accessToken: null, redirected: true };
    }
    throw error;
  }
}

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
  path: string | null
) {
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

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firebase client is offline or initializing.');
    }
    return false;
  }
}
