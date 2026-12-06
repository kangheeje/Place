import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { deleteMedia, persistMedia } from '../data/mediaStore';
import { repository } from '../data/repository';
import { createId } from '../domain/geo';
import { emptyMemory, importGeotaggedPhotos, recordTrackSegment, recordVisit, type IncomingPhoto } from '../domain/memory';
import { resolveTheme, type ThemeId, type ThemeTokens } from '../domain/themes';
import type { LocationMode, MemoryState, PinFilter, Rating, User, UserSettings, VisitSource } from '../domain/types';
import type { LatLng } from '../domain/types';
import { stopBackgroundTracking } from '../location/trackTask';

type SaveInput = {
  latitude: number;
  longitude: number;
  source: Extract<VisitSource, 'camera' | 'pin'>;
  rating: Rating;
  textMemo: string;
  voiceMemoUri: string | null;
  photoUri: string | null;
};

type AppStateValue = {
  ready: boolean;
  theme: ThemeTokens;
  user: User | null;
  settings: UserSettings | null;
  memory: MemoryState;
  login: (user: User) => Promise<void>;
  logout: () => Promise<void>;
  completeOnboarding: () => Promise<void>;
  importPhotos: (photos: IncomingPhoto[]) => Promise<{ addedPhotos: number; addedPlaces: number }>;
  saveVisit: (input: SaveInput) => Promise<void>;
  recordMovement: (from: LatLng, to: LatLng) => Promise<void>;
  setLocationMode: (mode: LocationMode) => Promise<void>;
  setFilter: (filter: PinFilter) => Promise<void>;
  setTheme: (id: ThemeId) => Promise<void>;
  accent: string | null;
  setAccent: (accent: string | null) => Promise<void>;
  clearMemory: () => Promise<void>;
};

const AppStateContext = createContext<AppStateValue | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(repository.loaded);
  const [themeId, setThemeId] = useState(repository.themeId);
  const [accent, setAccentState] = useState(repository.accent);
  const [user, setUser] = useState<User | null>(() => {
    const id = repository.sessionUserId;
    return id ? repository.userById(id) : null;
  });
  const [settings, setSettings] = useState<UserSettings | null>(() => {
    const id = repository.sessionUserId;
    return id ? repository.settingsFor(id) : null;
  });
  const [memory, setMemory] = useState<MemoryState>(() => {
    const id = repository.sessionUserId;
    return id ? repository.memoryFor(id) : emptyMemory();
  });

  useEffect(() => {
    let alive = true;
    const apply = () => {
      if (!alive) return;
      setThemeId(repository.themeId);
      setAccentState(repository.accent);
      const id = repository.sessionUserId;
      setUser(id ? repository.userById(id) : null);
      setSettings(id ? repository.settingsFor(id) : null);
      setMemory(id ? repository.memoryFor(id) : emptyMemory());
      setReady(true);
    };
    const unsubscribe = repository.subscribe(apply);
    void repository.init().then(apply);
    return () => {
      alive = false;
      unsubscribe();
    };
  }, []);

  const value = useMemo<AppStateValue>(() => {
    return {
      ready,
      theme: resolveTheme(themeId, accent),
      accent,
      user,
      settings,
      memory,
      async login(next) {
        await repository.login(next);
      },
      async logout() {
        await stopBackgroundTracking();
        await repository.logout();
      },
      async completeOnboarding() {
        const id = repository.sessionUserId;
        if (!id) return;
        await repository.updateSettings({ ...repository.settingsFor(id), onboardingComplete: true });
      },
      async importPhotos(photos) {
        const id = repository.sessionUserId;
        if (!id) return { addedPhotos: 0, addedPlaces: 0 };
        const stored: IncomingPhoto[] = [];
        for (const photo of photos) {
          const keepOriginal = photo.uri.startsWith('ph://') || photo.uri.startsWith('content://') || photo.uri.startsWith('data:image/svg');
          const uri = keepOriginal ? photo.uri : await persistMedia(photo.uri, createId('media'));
          stored.push({ ...photo, uri });
        }
        const result = importGeotaggedPhotos(repository.memoryFor(id), {
          userId: id,
          photos: stored,
          now: new Date().toISOString(),
        });
        await repository.replaceMemory(id, result.state);
        return { addedPhotos: result.addedPhotos, addedPlaces: result.addedPlaces };
      },
      async saveVisit(input) {
        const id = repository.sessionUserId;
        if (!id) return;
        const now = new Date().toISOString();
        const photoUri = input.photoUri ? await persistMedia(input.photoUri, createId('media')) : null;
        const voiceMemoUri = input.voiceMemoUri ? await persistMedia(input.voiceMemoUri, createId('media')) : null;
        const next = recordVisit(repository.memoryFor(id), {
          userId: id,
          latitude: input.latitude,
          longitude: input.longitude,
          source: input.source,
          explicitRating: input.rating,
          textMemo: input.textMemo,
          voiceMemoUri,
          photo: photoUri ? { uri: photoUri, takenAt: now } : null,
          visitedAt: now,
          now,
        });
        await repository.replaceMemory(id, next);
      },
      async recordMovement(from, to) {
        const id = repository.sessionUserId;
        if (!id) return;
        const mode = repository.settingsFor(id).locationMode;
        const current = repository.memoryFor(id);
        const next = recordTrackSegment(current, {
          userId: id,
          from,
          to,
          mode,
          recordedAt: new Date().toISOString(),
        });
        if (next.trackPoints.length === current.trackPoints.length) return;
        await repository.replaceMemory(id, next);
      },
      async setLocationMode(mode) {
        const id = repository.sessionUserId;
        if (!id) return;
        await repository.updateSettings({ ...repository.settingsFor(id), locationMode: mode });
      },
      async setTheme(id) {
        await repository.setTheme(id);
      },
      async setAccent(next) {
        await repository.setAccent(next);
      },
      async setFilter(filter) {
        const id = repository.sessionUserId;
        if (!id) return;
        await repository.updateSettings({ ...repository.settingsFor(id), pinFilter: filter });
      },
      async clearMemory() {
        const id = repository.sessionUserId;
        if (!id) return;
        const memory = repository.memoryFor(id);
        const uris = [
          ...memory.photos.map((photo) => photo.uri),
          ...memory.visits.flatMap((visit) => (visit.voiceMemoUri ? [visit.voiceMemoUri] : [])),
        ];
        await repository.clearUserMemory(id);
        for (const uri of uris) await deleteMedia(uri);
      },
    };
  }, [ready, themeId, accent, user, settings, memory]);

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppStateValue {
  const value = useContext(AppStateContext);
  if (!value) throw new Error('AppStateProvider가 없습니다.');
  return value;
}
