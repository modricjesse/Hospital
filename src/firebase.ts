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

// Clean Google Auth Provider for general sign-in (explicit account picker prevents stale loops)
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Dedicated Gmail Workspace Provider (incremental OAuth with least-privilege Gmail scopes)
export const GMAIL_OAUTH_SCOPES = [
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.readonly',
];

export const gmailGoogleProvider = new GoogleAuthProvider();
GMAIL_OAUTH_SCOPES.forEach((scope) => gmailGoogleProvider.addScope(scope));
gmailGoogleProvider.setCustomParameters({
  prompt: 'consent select_account',
  include_granted_scopes: 'true',
});

const PENDING_GMAIL_REDIRECT_KEY = 'hospichain_pending_gmail_oauth';

// In-memory Gmail-scoped access token cache (NEVER populated from basic login, never persisted to storage)
let cachedGmailAccessToken: string | null = null;
let lastAuthError: unknown = null;

export function setCachedGmailAccessToken(token: string | null) {
  cachedGmailAccessToken = token;
}

export function getCachedGmailAccessToken(): string | null {
  return cachedGmailAccessToken;
}

// Backwards-compatible aliases used by GmailAssistantModal and HospitalContext
export const setCachedAccessToken = setCachedGmailAccessToken;
export const getCachedAccessToken = getCachedGmailAccessToken;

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
        title: 'Domain Not Authorized',
        message: `Add ${currentHost} to Firebase Authorized Domains, then retry sign-in.`,
        domainToAdd: currentHost,
        actionUrl: `https://console.firebase.google.com/project/${projectId}/authentication/settings`,
        actionLabel: 'Authorized Domains',
        canRetryWithRedirect: false,
      };
    case 'auth/popup-blocked':
      return {
        code,
        title: 'Popup Blocked',
        message: 'Browser blocked the sign-in window. Use Redirect Sign-In instead.',
        canRetryWithRedirect: true,
      };
    case 'auth/popup-closed-by-user':
      return {
        code,
        title: 'Sign-In Interrupted',
        message: 'The popup closed before signing in. Try Redirect Sign-In below.',
        domainToAdd: currentHost && currentHost !== 'localhost' ? currentHost : undefined,
        actionUrl: `https://console.firebase.google.com/project/${projectId}/authentication/settings`,
        actionLabel: 'Check Domains',
        canRetryWithRedirect: true,
      };
    case 'auth/cancelled-popup-request':
      return {
        code,
        title: 'Sign-In Already Open',
        message: 'Complete the active Google sign-in window or use Redirect Sign-In.',
        canRetryWithRedirect: true,
      };
    case 'auth/operation-not-allowed':
      return {
        code,
        title: 'Google Provider Disabled',
        message: 'Enable Google Sign-In in Firebase Authentication settings.',
        actionUrl: `https://console.firebase.google.com/project/${projectId}/authentication/providers`,
        actionLabel: 'Enable Google',
      };
    case 'auth/internal-error':
    case 'auth/web-storage-unsupported':
      return {
        code,
        title: 'Browser Privacy Blocked Popup',
        message: 'Use Full-Page Redirect Sign-In to complete authentication smoothly.',
        canRetryWithRedirect: true,
      };
    case 'auth/network-request-failed':
      return {
        code,
        title: 'Connection Interrupted',
        message: 'Check your network connection and retry Google Sign-In.',
        canRetryWithRedirect: true,
      };
    default:
      return {
        code,
        title: 'Sign-In Notice',
        message: rawMessage,
        domainToAdd: currentHost && currentHost !== 'localhost' ? currentHost : undefined,
        actionUrl: `https://console.firebase.google.com/project/${projectId}/authentication/settings`,
        actionLabel: 'Auth Settings',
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
 * Only populates the Gmail token if the redirect was explicitly initiated for Gmail scopes.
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
    const wasGmailOAuth =
      typeof window !== 'undefined' &&
      window.sessionStorage?.getItem(PENDING_GMAIL_REDIRECT_KEY) === '1';

    if (wasGmailOAuth) {
      window.sessionStorage.removeItem(PENDING_GMAIL_REDIRECT_KEY);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        cachedGmailAccessToken = credential.accessToken;
      }
    }
    return { user: result.user, error: null };
  } catch (error: any) {
    if (typeof window !== 'undefined') {
      window.sessionStorage?.removeItem(PENDING_GMAIL_REDIRECT_KEY);
    }
    lastAuthError = error;
    return { user: null, error: formatFirebaseAuthError(error) };
  }
}

/**
 * Initiates basic Google Sign-In via popup with automatic fallback to full-page redirect.
 * Deliberately does NOT cache the basic login access token as a Gmail token (prevents 403 insufficient scope errors).
 */
export async function signInWithGoogle(): Promise<GoogleSignInOutcome> {
  lastAuthError = null;
  try {
    await setPersistence(auth, browserLocalPersistence).catch(() => {});
    const result = await signInWithPopup(auth, googleProvider);
    return { user: result.user, redirected: false, error: null };
  } catch (error: any) {
    const code = error?.code || '';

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
 * Requests explicit gmail.send + gmail.readonly scopes and caches the resulting scoped token in memory.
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
          'Google did not return Gmail permission. Please check the Gmail boxes in the Google consent screen.',
      };
    }

    cachedGmailAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedGmailAccessToken, redirected: false };
  } catch (error: any) {
    if (REDIRECT_FALLBACK_CODES.has(error?.code || '')) {
      if (typeof window !== 'undefined') {
        window.sessionStorage?.setItem(PENDING_GMAIL_REDIRECT_KEY, '1');
      }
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
