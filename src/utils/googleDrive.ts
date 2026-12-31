import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { type GameBookBackupPayload, parseBackupJson } from './storage';

export const SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.readonly',
];
export const DRIVE_BACKUP_FILENAME = 'gamebook-backup.json';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of SCOPES) {
  provider.addScope(scope);
}

// Keep the OAuth access token strictly in memory — never persist in localStorage or sessionStorage.
let isSigningIn = false;
let cachedAccessToken: string | null = null;

export class DriveAuthError extends Error {
  constructor(message = 'Your Google Drive session expired. Please sign in again.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

export interface DriveBackupFileMeta {
  id: string;
  name: string;
  modifiedTime?: string;
  size?: string;
  webViewLink?: string;
}

export function initDriveAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthCleared?: () => void
): () => void {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user && cachedAccessToken) {
      onAuthSuccess?.(user, cachedAccessToken);
      return;
    }
    if (!user) {
      cachedAccessToken = null;
      onAuthCleared?.();
      return;
    }
    if (!isSigningIn) {
      cachedAccessToken = null;
      onAuthCleared?.();
    }
  });
}

export async function signInForGoogleDrive(): Promise<{
  user: User;
  accessToken: string;
}> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Could not obtain Google Drive access. Please try signing in again.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export async function signOutGoogleDrive(): Promise<void> {
  cachedAccessToken = null;
  await auth.signOut();
}

export function getCachedDriveToken(): string | null {
  return cachedAccessToken;
}

async function handleDriveResponseError(res: Response): Promise<never> {
  if (res.status === 401) {
    cachedAccessToken = null;
    throw new DriveAuthError();
  }
  let detail = '';
  try {
    const errJson = (await res.json()) as { error?: { message?: string } };
    detail = errJson?.error?.message ?? '';
  } catch {
    // Ignore parse error
  }
  if (res.status === 404) {
    throw new Error(
      'Drive file not found. Check the link and make sure it is shared with your Google account.'
    );
  }
  if (res.status === 403) {
    throw new Error(
      detail ||
        'Access denied to this Google Drive file. Make sure the file is shared with your signed-in Google account.'
    );
  }
  throw new Error(detail || `Google Drive request failed (${res.status}).`);
}

export async function findGameBookDriveBackup(
  accessToken: string
): Promise<DriveBackupFileMeta | null> {
  const query = encodeURIComponent(
    `name='${DRIVE_BACKUP_FILENAME}' and trashed=false`
  );
  const url = `https://www.googleapis.com/drive/v3/files?q=${query}&orderBy=modifiedTime desc&pageSize=10&supportsAllDrives=true&includeItemsFromAllDrives=true&fields=files(id,name,modifiedTime,size,webViewLink)`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    await handleDriveResponseError(res);
  }
  const data = (await res.json()) as { files?: DriveBackupFileMeta[] };
  return data.files?.[0] ?? null;
}

export async function getDriveFileMeta(
  accessToken: string,
  fileId: string
): Promise<DriveBackupFileMeta> {
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?supportsAllDrives=true&fields=id,name,modifiedTime,size,webViewLink`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    await handleDriveResponseError(res);
  }
  return (await res.json()) as DriveBackupFileMeta;
}

export async function uploadGameBookDriveBackup(
  accessToken: string,
  payload: GameBookBackupPayload,
  existingFileId?: string | null
): Promise<DriveBackupFileMeta> {
  const boundary = `gamebook_boundary_${Date.now()}`;
  const metadata = { name: DRIVE_BACKUP_FILENAME, mimeType: 'application/json' };
  const fileContent = JSON.stringify(payload, null, 2);

  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${fileContent}\r\n` +
    `--${boundary}--`;

  const endpoint = existingFileId
    ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(existingFileId)}?uploadType=multipart&supportsAllDrives=true&fields=id,name,modifiedTime,size,webViewLink`
    : `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,modifiedTime,size,webViewLink`;

  const res = await fetch(endpoint, {
    method: existingFileId ? 'PATCH' : 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body,
  });

  if (!res.ok) {
    await handleDriveResponseError(res);
  }
  return (await res.json()) as DriveBackupFileMeta;
}

export async function downloadGameBookDriveBackup(
  accessToken: string,
  fileId: string
): Promise<GameBookBackupPayload> {
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    await handleDriveResponseError(res);
  }
  const text = await res.text();
  return parseBackupJson(text);
}
