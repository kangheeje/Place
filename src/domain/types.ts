export type AuthProvider = 'kakao' | 'naver' | 'apple' | 'google' | 'mock';

export type Rating = 'in' | 'out' | 'unrated';

export type VisitSource = 'camera' | 'pin' | 'photo_import';

export type LocationMode = 'always' | 'while_using';

export type PinFilter = 'in' | 'out' | 'all';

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

/** A rating lives on a coordinate. A later store can be matched to this point without moving the visits. */
export type Place = {
  id: string;
  userId: string;
  latitude: number;
  longitude: number;
  rating: Rating;
  label: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Visit = {
  id: string;
  placeId: string;
  userId: string;
  visitedAt: string;
  /** Null on a library import, which must not change an existing rating. */
  explicitRating: Rating | null;
  source: VisitSource;
  latitude: number;
  longitude: number;
  textMemo: string | null;
  voiceMemoUri: string | null;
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
};

export type TrackPoint = {
  id: string;
  userId: string;
  latitude: number;
  longitude: number;
  recordedAt: string;
};

export type MemoryState = {
  places: Place[];
  visits: Visit[];
  photos: Photo[];
  trackPoints: TrackPoint[];
};
