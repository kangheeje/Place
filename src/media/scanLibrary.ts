import { AssetField, MediaType, Query, requestPermissionsAsync } from 'expo-media-library';
import { Platform } from 'react-native';
import exifr from 'exifr';
import { LIBRARY_SCAN_LIMIT } from '../domain/constants';
import { isValidLatLng } from '../domain/geo';
import type { IncomingPhoto } from '../domain/memory';

export type ScanResult = {
  photos: IncomingPhoto[];
  scanned: number;
  truncated: boolean;
  unavailable: 'browser' | 'denied' | 'error' | null;
};

function toIso(value: number | null | undefined, fallback: string): string {
  if (value == null || !Number.isFinite(value)) return fallback;
  const millis = value < 1e12 ? value * 1000 : value;
  const date = new Date(millis);
  return Number.isNaN(date.getTime()) ? fallback : date.toISOString();
}

export async function scanLibrary(
  onProgress?: (scanned: number, found: number) => void,
): Promise<ScanResult> {
  if (Platform.OS === 'web') {
    return { photos: [], scanned: 0, truncated: false, unavailable: 'browser' };
  }
  try {
    const permission = await requestPermissionsAsync(false, ['photo']);
    if (!permission.granted) {
      return { photos: [], scanned: 0, truncated: false, unavailable: 'denied' };
    }
    const photos: IncomingPhoto[] = [];
    const pageSize = 40;
    let scanned = 0;
    while (scanned < LIBRARY_SCAN_LIMIT) {
      const assets = await new Query()
        .eq(AssetField.MEDIA_TYPE, MediaType.IMAGE)
        .orderBy({ key: AssetField.CREATION_TIME, ascending: false })
        .limit(pageSize)
        .offset(scanned)
        .exe();
      if (assets.length === 0) break;
      for (const asset of assets) {
        try {
          const location = await asset.getLocation();
          if (!location || !isValidLatLng(location.latitude, location.longitude)) continue;
          const [uri, created] = await Promise.all([asset.getUri(), asset.getCreationTime()]);
          photos.push({
            uri,
            latitude: location.latitude,
            longitude: location.longitude,
            takenAt: toIso(created, new Date().toISOString()),
          });
        } catch {
          // A single unreadable asset should not abort the scan.
        }
      }
      scanned += assets.length;
      onProgress?.(scanned, photos.length);
      if (assets.length < pageSize) {
        return { photos, scanned, truncated: false, unavailable: null };
      }
    }
    return { photos, scanned, truncated: scanned >= LIBRARY_SCAN_LIMIT, unavailable: null };
  } catch {
    return { photos: [], scanned: 0, truncated: false, unavailable: 'error' };
  }
}

async function readAsDataUrl(file: File): Promise<string> {
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export async function photosFromFiles(files: File[]): Promise<IncomingPhoto[]> {
  const photos: IncomingPhoto[] = [];
  for (const file of files) {
    try {
      const gps = (await exifr.gps(file)) as { latitude?: number; longitude?: number } | undefined;
      if (!gps || gps.latitude == null || gps.longitude == null || !isValidLatLng(gps.latitude, gps.longitude)) {
        continue;
      }
      const parsed = (await exifr.parse(file, { pick: ['DateTimeOriginal'] })) as
        | { DateTimeOriginal?: Date | string }
        | undefined;
      const taken = parsed?.DateTimeOriginal ? new Date(parsed.DateTimeOriginal) : new Date(file.lastModified);
      photos.push({
        uri: await readAsDataUrl(file),
        latitude: gps.latitude,
        longitude: gps.longitude,
        takenAt: Number.isNaN(taken.getTime()) ? new Date().toISOString() : taken.toISOString(),
      });
    } catch {
      // Files without readable EXIF are skipped.
    }
  }
  return photos;
}

export function chooseImageFiles(): Promise<File[]> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') {
      resolve([]);
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.multiple = true;
    input.onchange = () => resolve(Array.from(input.files ?? []));
    input.click();
  });
}
