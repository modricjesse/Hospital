import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  reauthenticateWithPopup,
  User,
} from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

// Initialize Firebase, Firestore, and Auth from provisioned project config
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, (firebaseConfig as any).firestoreDatabaseId);
export const auth = getAuth(app);

// Initialize the Google Auth Provider (clean default configuration)
export const googleProvider = new GoogleAuthProvider();

// Dedicated Gmail Clinical Dispatch provider (used only when explicitly authorizing Gmail)
export const gmailGoogleProvider = new GoogleAuthProvider();
gmailGoogleProvider.addScope('https://mail.google.com/');
gmailGoogleProvider.addScope('https://www.googleapis.com/auth/gmail.send');
gmailGoogleProvider.addScope('https://www.googleapis.com/auth/gmail.readonly');
gmailGoogleProvider.addScope('https://www.googleapis.com/auth/gmail.modify');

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

export interface AuthErrorDetails {
  code: string;
  title: string;
  message: string;
  actionUrl?: string;
  actionLabel?: string;
  domainToAdd?: string;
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
        title: 'App Domain Not Authorized in Firebase',
        message: `The current domain (${currentHost}) is not listed under Authorized Domains in Firebase Authentication. Add this domain in Firebase Console, then retry Google Sign-In.`,
        domainToAdd: currentHost,
        actionUrl: `https://console.firebase.google.com/project/${projectId}/authentication/settings`,
        actionLabel: 'Open Firebase Auth Settings',
      };
    case 'auth/popup-blocked':
      return {
        code,
        title: 'Sign-In Popup Was Blocked',
        message:
          'Your browser blocked the Google Sign-In popup window. Allow popups for this site in your browser address bar, then click Sign in with Google again.',
      };
    case 'auth/popup-closed-by-user':
      return {
        code,
        title: 'Sign-In Window Closed',
        message:
          'The Google Sign-In window was closed before completing authentication. Click Sign in with Google to try again.',
      };
    case 'auth/cancelled-popup-request':
      return {
        code,
        title: 'Sign-In Already in Progress',
        message: 'A previous Google Sign-In window was replaced. Please finish signing in within the active popup.',
      };
    case 'auth/operation-not-allowed':
      return {
        code,
        title: 'Google Sign-In Provider Disabled',
        message:
          'Google Sign-In is currently disabled in Firebase Authentication. Enable the Google provider under Sign-in method in Firebase Console.',
        actionUrl: `https://console.firebase.google.com/project/${projectId}/authentication/providers`,
        actionLabel: 'Enable Google Provider',
      };
    case 'auth/network-request-failed':
      return {
        code,
        title: 'Network Connection Issue',
        message:
          'Could not reach Google Authentication servers. Check your internet connection or browser privacy blockers and try again.',
      };
    default:
      return {
        code,
        title: 'Google Sign-In Error',
        message: `${rawMessage} (${code})`,
        actionUrl: `https://console.firebase.google.com/project/${projectId}/authentication/settings`,
        actionLabel: 'Check Firebase Auth Settings',
      };
  }
}

/**
 * Initiates the Google Sign-In flow via a popup window.
 */
export const signInWithGoogle = async (): Promise<User | null> => {
  lastAuthError = null;
  try {
    const result = await signInWithPopup(auth, googleProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    const token = credential?.accessToken;
    if (token) {
      cachedAccessToken = token;
    }

    const user = result.user;
    console.log('Successfully logged in:', user.displayName);
    return user;
  } catch (error: any) {
    lastAuthError = error;
    console.error('Authentication failed:', error?.code, error?.message);
    return null;
  }
};

export async function authorizeGmailWorkspace(): Promise<{
  user: User;
  accessToken: string;
}> {
  const result = auth.currentUser
    ? await reauthenticateWithPopup(auth.currentUser, gmailGoogleProvider)
    : await signInWithPopup(auth, gmailGoogleProvider);

  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) {
    throw {
      code: 'auth/missing-gmail-token',
      message: 'Google did not return a Gmail access token. Please grant Gmail permission in the consent popup.',
    };
  }

  cachedAccessToken = credential.accessToken;
  return { user: result.user, accessToken: cachedAccessToken };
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
