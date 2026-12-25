import { initializeApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore, initializeFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

// Optional Firebase App Check: activates automatically once VITE_RECAPTCHA_SITE_KEY is configured
const recaptchaSiteKey = (import.meta.env.VITE_RECAPTCHA_SITE_KEY ?? '').trim();
if (recaptchaSiteKey && typeof window !== 'undefined') {
  initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(recaptchaSiteKey),
    isTokenAutoRefreshEnabled: true,
  });
}

// Pass explicit firestoreDatabaseId from firebase-applet-config.json (never rely on default).
// Use XHR long polling in browsers because this app only performs one-shot reads/writes and
// sandboxed preview iframes, proxies, or WebViews can buffer Fetch/WebChannel streams past 10s.
type ExtendedFirestoreSettings = Parameters<typeof initializeFirestore>[1] & {
  useFetchStreams?: boolean;
};

function createDb() {
  if (typeof window !== 'undefined') {
    try {
      const settings: ExtendedFirestoreSettings = {
        experimentalForceLongPolling: true,
        experimentalLongPollingOptions: { timeoutSeconds: 10 },
        useFetchStreams: false,
      };
      return initializeFirestore(app, settings, firebaseConfig.firestoreDatabaseId);
    } catch {
      // Reuse existing instance if already initialized
    }
  }
  return getFirestore(app, firebaseConfig.firestoreDatabaseId);
}

export const db = createDb();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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
): never {
  const isDev = Boolean(import.meta.env.DEV);
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: isDev ? auth.currentUser?.email ?? null : null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: isDev ? provider.email : null,
        })) ?? [],
    },
    operationType,
    path,
  };
  if (isDev) {
    console.error('Firestore Error: ', JSON.stringify(errInfo));
  }
  throw new Error(JSON.stringify(errInfo));
}
