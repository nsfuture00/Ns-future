import { auth } from './firebase';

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

export function formatFriendlyError(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  if (!raw) return fallback;

  let extracted = raw;
  try {
    const parsed = JSON.parse(raw) as { error?: string; path?: string };
    if (parsed.error) {
      extracted = parsed.path ? `${parsed.error} (${parsed.path})` : parsed.error;
    }
  } catch {
    // Not JSON
  }

  if (extracted.includes('auth/operation-not-allowed')) {
    return 'Turn on "Email/Password" once in Firebase Console (Authentication -> Sign-in method -> Email/Password). Students still log in with your Fixed ID & Password only — public signup stays blocked.';
  }
  if (extracted.includes('auth/too-many-requests')) {
    return 'Too many incorrect login attempts. Please wait a few minutes and try again with the exact ID and password.';
  }
  if (extracted.includes('auth/user-disabled')) {
    return 'This login account is disabled in Firebase Authentication. Contact the Admin to create a new Fixed ID.';
  }
  if (extracted.includes('auth/popup-closed-by-user')) {
    return 'Google sign-in popup was closed before finishing. Please try again.';
  }
  if (extracted.includes('auth/requires-recent-login')) {
    return 'For security, please sign out and sign back in, then set your new password.';
  }
  if (extracted.includes('storage/')) {
    return 'File upload could not complete (ensure Firebase Storage is enabled in your Firebase project, or paste an https:// link instead).';
  }
  if (extracted.toLowerCase().includes('the client is offline')) {
    return 'Cannot reach Firebase right now. Please check your internet connection and refresh.';
  }
  if (extracted.toLowerCase().includes('missing or insufficient permissions')) {
    return 'Permission denied for this action. Verify your account role and Firestore rules.';
  }
  return extracted;
}

