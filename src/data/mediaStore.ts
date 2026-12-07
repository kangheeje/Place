import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

const DB_NAME = 'inplace-media';
const STORE = 'blobs';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function idbPut(id: string, value: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(value, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

async function idbGet(id: string): Promise<string | null> {
  const db = await openDb();
  const value = await new Promise<string | null>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const request = tx.objectStore(STORE).get(id);
    request.onsuccess = () => resolve((request.result as string | undefined) ?? null);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return value;
}

async function uriToDataUrl(uri: string): Promise<string> {
  if (uri.startsWith('data:')) return uri;
  const response = await fetch(uri);
  const blob = await response.blob();
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export async function persistMedia(sourceUri: string, id: string): Promise<string> {
  if (sourceUri.startsWith('data:image/svg') || sourceUri.startsWith('idb:')) return sourceUri;
  if (Platform.OS === 'web') {
    const dataUrl = await uriToDataUrl(sourceUri);
    await idbPut(id, dataUrl);
    return `idb:${id}`;
  }
  try {
    const directory = new Directory(Paths.document, 'media');
    if (!directory.exists) directory.create({ intermediates: true });
    const extension = sourceUri.includes('.m4a') ? 'm4a' : sourceUri.includes('.webm') ? 'webm' : 'jpg';
    const destination = new File(directory, `${id}.${extension}`);
    const source = new File(sourceUri);
    await source.copy(destination);
    return destination.uri;
  } catch {
    return sourceUri;
  }
}

export async function deleteMedia(uri: string): Promise<void> {
  if (uri.startsWith('idb:')) {
    const id = uri.slice(4);
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return;
  }
  if (Platform.OS === 'web' || !uri.includes('/media/')) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // Already gone.
  }
}

export async function resolveMedia(uri: string): Promise<string> {
  if (!uri.startsWith('idb:')) return uri;
  return (await idbGet(uri.slice(4))) ?? '';
}
