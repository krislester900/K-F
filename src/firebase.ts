import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from "firebase/auth";
import { doc, getDocFromServer, getFirestore } from "firebase/firestore";
import firebaseConfig from "../firebase-applet-config.json";

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write"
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

function redactAuthInfo() {
  const user = auth.currentUser;
  if (!user) return { userId: null };
  // Avoid leaking PII in logs; keep minimal identifiers for debugging.
  return {
    userId: user.uid,
    emailVerified: user.emailVerified ?? null,
    isAnonymous: user.isAnonymous ?? null,
    providerCount: user.providerData?.length ?? 0
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: redactAuthInfo(),
    operationType,
    path
  };
  console.error("Firestore Error:", JSON.stringify(errInfo));
  const safeMessage =
    error instanceof Error && /permission|insufficient|unauth/i.test(error.message)
      ? "Accès refusé ou session expirée. Réessaie après reconnexion."
      : "Une erreur est survenue. Réessaie.";
  throw new Error(safeMessage);
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.error("Veuillez vérifier votre configuration Firebase : client hors ligne.");
    }
  }
}

void testConnection();

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutUser() {
  return signOut(auth);
}
