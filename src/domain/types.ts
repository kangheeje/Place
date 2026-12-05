/**
 * Stage 1 keeps every memory private and anchored to a coordinate.
 * A store (stage 2), a trip (stage 3), or a social graph can be attached later
 * without rewriting visit history: `storeId` and `tripId` stay null for now,
 * and `visibility` is always `private`.
 */

export type AuthProvider = 'kakao' | 'naver' | 'apple' | 'google' | 'mock';

export type Rating = 'in' | 'out' | 'unrated';

export type VisitSource = 'camera' | 'pin' | 'photo_import';

export type LocationMode = 'always' | 'while_using';

export type PinFilter = 'in' | 'out' | 'all';

export type Visibility = 'private';

export type LatLng = {
  latitude: number;
  longitude: number;
};

export type User = {
  id: string;
  provider: AuthProvider;
  providerUserId: string;
  displayName: string;
  email: string | null;
  createdAt: string;
};

export type UserSettings = {
  userId: string;
  locationMode: LocationMode;
  pinFilter: PinFilter;
  onboardingComplete: boolean;
};

export type Place = {
  id: string;
  userId: string;
  latitude: number;
  longitude: number;
  /** Precision 8 (~20m). Future store matching can query by prefix. */
  geohash: string;
  /** Latest rating chosen for this coordinate. Unrated places draw no pin. */
  rating: Rating;
  /** Reserved for stage 2. A store can be linked without moving the rating. */
  storeId: string | null;
  /** Optional human label. Not a store record. */
  label: string | null;
  visibility: Visibility;
  createdAt: string;
  updatedAt: string;
};

export type Visit = {
  id: string;
  placeId: string;
  userId: string;
  visitedAt: string;
  /**
   * What the user picked on this visit.
   * Null means a library import, which must not change an existing rating.
   */
  explicitRating: Rating | null;
  /** Place rating after this visit was applied. */
  ratingAfter: Rating;
  source: VisitSource;
  latitude: number;
  longitude: number;
  textMemo: string | null;
  voiceMemoUri: string | null;
  /** Reserved for stage 3. */
  tripId: string | null;
  visibility: Visibility;
};

export type Photo = {
  id: string;
  placeId: string;
  visitId: string;
  userId: string;
  uri: string;
  latitude: number;
  longitude: number;
  takenAt: string;
  fromLibrary: boolean;
};

export type TrackPoint = {
  id: string;
  userId: string;
  latitude: number;
  longitude: number;
  recordedAt: string;
  accuracyM: number | null;
};

export type MemoryState = {
  places: Place[];
  visits: Visit[];
  photos: Photo[];
  trackPoints: TrackPoint[];
};

export type IdFactory = (prefix: string) => string;
