import { IMPORT_MERGE_MS, PLACE_MATCH_RADIUS_M, TRACK_FILL_MAX_GAP_M, TRACK_MIN_DISTANCE_M } from './constants';
import { createId, haversineMeters, isValidLatLng, pointsAlong } from './geo';
import type { LatLng, LocationMode, MemoryState, Photo, Place, Rating, TrackPoint, Visit, VisitSource } from './types';

export type IncomingPhoto = {
  uri: string;
  latitude: number;
  longitude: number;
  takenAt: string;
  label?: string | null;
  textMemo?: string | null;
};

export type RecordVisitInput = {
  userId: string;
  latitude: number;
  longitude: number;
  source: VisitSource;
  explicitRating: Rating | null;
  textMemo?: string | null;
  voiceMemoUri?: string | null;
  photo?: { uri: string; takenAt: string } | null;
  visitedAt: string;
  now: string;
  label?: string | null;
};

export function emptyMemory(): MemoryState {
  return { places: [], visits: [], photos: [], trackPoints: [] };
}

export function normalizeMemo(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? '';
  return trimmed.length > 0 ? trimmed.slice(0, 500) : null;
}

export function findNearestPlace(
  places: Place[],
  userId: string,
  latitude: number,
  longitude: number,
  radiusM: number,
): Place | null {
  let best: Place | null = null;
  let bestDistance = radiusM;
  for (const place of places) {
    if (place.userId !== userId) continue;
    const distance = haversineMeters(place, { latitude, longitude });
    if (distance <= bestDistance) {
      best = place;
      bestDistance = distance;
    }
  }
  return best;
}

export function visitsForPlace(state: MemoryState, placeId: string): Visit[] {
  return state.visits
    .filter((visit) => visit.placeId === placeId)
    .sort((a, b) => (a.visitedAt < b.visitedAt ? 1 : a.visitedAt > b.visitedAt ? -1 : 0));
}

export function photosForPlace(state: MemoryState, placeId: string): Photo[] {
  return state.photos
    .filter((photo) => photo.placeId === placeId)
    .sort((a, b) => (a.takenAt < b.takenAt ? 1 : a.takenAt > b.takenAt ? -1 : 0));
}

function nextRating(current: Rating | null, explicit: Rating | null): Rating {
  if (explicit == null) return current ?? 'unrated';
  return explicit;
}

export function recordVisit(state: MemoryState, input: RecordVisitInput): MemoryState {
  if (!isValidLatLng(input.latitude, input.longitude)) {
    throw new Error('잘못된 좌표입니다.');
  }

  if (input.photo && state.photos.some((photo) => photo.userId === input.userId && photo.uri === input.photo?.uri)) {
    return state;
  }

  const existing = findNearestPlace(
    state.places,
    input.userId,
    input.latitude,
    input.longitude,
    PLACE_MATCH_RADIUS_M,
  );

  if (existing && input.source === 'photo_import' && input.explicitRating == null && input.photo) {
    const taken = Date.parse(input.visitedAt);
    const recent = state.visits.find((visit) => {
      if (visit.placeId !== existing.id || visit.source !== 'photo_import') return false;
      return Math.abs(Date.parse(visit.visitedAt) - taken) <= IMPORT_MERGE_MS;
    });
    if (recent) {
      const photo: Photo = {
        id: createId('photo'),
        placeId: existing.id,
        visitId: recent.id,
        userId: input.userId,
        uri: input.photo.uri,
        latitude: input.latitude,
        longitude: input.longitude,
        takenAt: input.photo.takenAt,
      };
      return { ...state, photos: [...state.photos, photo] };
    }
  }

  const rating = nextRating(existing?.rating ?? null, input.explicitRating);
  const place: Place = existing
    ? {
        ...existing,
        rating,
        updatedAt: input.now,
        label: existing.label ?? input.label ?? null,
      }
    : {
        id: createId('place'),
        userId: input.userId,
        latitude: input.latitude,
        longitude: input.longitude,
        rating,
        label: input.label ?? null,
        createdAt: input.now,
        updatedAt: input.now,
      };

  const visit: Visit = {
    id: createId('visit'),
    placeId: place.id,
    userId: input.userId,
    visitedAt: input.visitedAt,
    explicitRating: input.explicitRating,
    source: input.source,
    latitude: input.latitude,
    longitude: input.longitude,
    textMemo: normalizeMemo(input.textMemo),
    voiceMemoUri: input.voiceMemoUri ?? null,
  };

  const photos = input.photo
    ? [
        ...state.photos,
        {
          id: createId('photo'),
          placeId: place.id,
          visitId: visit.id,
          userId: input.userId,
          uri: input.photo.uri,
          latitude: input.latitude,
          longitude: input.longitude,
          takenAt: input.photo.takenAt,
        } satisfies Photo,
      ]
    : state.photos;

  return {
    ...state,
    places: existing ? state.places.map((item) => (item.id === place.id ? place : item)) : [...state.places, place],
    visits: [...state.visits, visit],
    photos,
  };
}

export function importGeotaggedPhotos(
  state: MemoryState,
  input: { userId: string; photos: IncomingPhoto[]; now: string },
): { state: MemoryState; addedPhotos: number; addedPlaces: number } {
  const placesBefore = state.places.length;
  const photosBefore = state.photos.length;
  const sorted = [...input.photos].sort((a, b) => a.takenAt.localeCompare(b.takenAt));
  let next = state;
  for (const photo of sorted) {
    if (!isValidLatLng(photo.latitude, photo.longitude)) continue;
    next = recordVisit(next, {
      userId: input.userId,
      latitude: photo.latitude,
      longitude: photo.longitude,
      source: 'photo_import',
      explicitRating: null,
      visitedAt: photo.takenAt,
      now: input.now,
      label: photo.label ?? null,
      textMemo: photo.textMemo ?? null,
      photo: { uri: photo.uri, takenAt: photo.takenAt },
    });
  }
  return {
    state: next,
    addedPhotos: next.photos.length - photosBefore,
    addedPlaces: next.places.length - placesBefore,
  };
}

function lastTrack(state: MemoryState, userId: string): TrackPoint | null {
  for (let index = state.trackPoints.length - 1; index >= 0; index -= 1) {
    const point = state.trackPoints[index];
    if (point?.userId === userId) return point;
  }
  return null;
}

export function recordTrackPoint(
  state: MemoryState,
  input: {
    userId: string;
    latitude: number;
    longitude: number;
    recordedAt: string;
    mode: LocationMode;
  },
): { state: MemoryState; recorded: boolean } {
  if (input.mode !== 'always') return { state, recorded: false };
  if (!isValidLatLng(input.latitude, input.longitude)) return { state, recorded: false };
  const previous = lastTrack(state, input.userId);
  if (previous && haversineMeters(previous, input) < TRACK_MIN_DISTANCE_M) {
    return { state, recorded: false };
  }
  const point: TrackPoint = {
    id: createId('track'),
    userId: input.userId,
    latitude: input.latitude,
    longitude: input.longitude,
    recordedAt: input.recordedAt,
  };
  return { state: { ...state, trackPoints: [...state.trackPoints, point] }, recorded: true };
}

/**
 * Fills a walked segment when the gap is short enough to be a real path.
 * A long jump records only the destination so a teleport does not paint a corridor across the city.
 */
export function recordTrackSegment(
  state: MemoryState,
  input: {
    userId: string;
    from: LatLng;
    to: LatLng;
    mode: LocationMode;
    recordedAt: string;
  },
): MemoryState {
  if (input.mode !== 'always') return state;
  const previous = lastTrack(state, input.userId);
  const start = previous ?? input.from;
  const gap = haversineMeters(start, input.to);
  const samples = gap <= TRACK_FILL_MAX_GAP_M ? pointsAlong(start, input.to, TRACK_MIN_DISTANCE_M) : [input.to];
  let next = state;
  for (const point of samples) {
    next = recordTrackPoint(next, {
      userId: input.userId,
      latitude: point.latitude,
      longitude: point.longitude,
      recordedAt: input.recordedAt,
      mode: 'always',
    }).state;
  }
  return next;
}
