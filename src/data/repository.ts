import AsyncStorage from '@react-native-async-storage/async-storage';
import { emptyMemory } from '../domain/memory';
import { DEFAULT_THEME_ID, accentFromUnknown, themeIdFromUnknown, type ThemeId } from '../domain/themes';
import type { MemoryState, Place, Photo, TrackPoint, User, UserSettings, Visit } from '../domain/types';

const STORAGE_KEY = 'inplace.db.v1';

type Database = {
  version: 1;
  themeId: ThemeId;
  accent: string | null;
  sessionUserId: string | null;
  users: User[];
  places: Place[];
  visits: Visit[];
  photos: Photo[];
  trackPoints: TrackPoint[];
  settings: UserSettings[];
};

function emptyDatabase(): Database {
  return {
    version: 1,
    themeId: DEFAULT_THEME_ID,
    accent: null,
    sessionUserId: null,
    users: [],
    places: [],
    visits: [],
    photos: [],
    trackPoints: [],
    settings: [],
  };
}

export function defaultSettings(userId: string): UserSettings {
  return {
    userId,
    locationMode: 'while_using',
    pinFilter: 'all',
    onboardingComplete: false,
  };
}

type Listener = () => void;

class Repository {
  private db: Database = emptyDatabase();
  private ready = false;
  private chain: Promise<void> = Promise.resolve();
  private listeners = new Set<Listener>();

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    for (const listener of this.listeners) listener();
  }

  hydrate(raw: unknown): void {
    const parsed = raw && typeof raw === 'object' ? (raw as Partial<Database>) : {};
    this.db = {
      ...emptyDatabase(),
      ...parsed,
      version: 1,
      themeId: themeIdFromUnknown(parsed.themeId),
      accent: accentFromUnknown(parsed.accent),
    };
    this.ready = true;
  }

  async init(): Promise<void> {
    if (this.ready) return;
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      this.hydrate(raw ? JSON.parse(raw) : null);
    } catch {
      this.db = emptyDatabase();
      this.ready = true;
    }
  }

  async setTheme(id: ThemeId): Promise<void> {
    await this.init();
    if (this.db.themeId === id) return;
    this.db.themeId = id;
    this.notify();
    await this.persist();
  }

  async setAccent(accent: string | null): Promise<void> {
    await this.init();
    const next = accentFromUnknown(accent);
    if (this.db.accent === next) return;
    this.db.accent = next;
    this.notify();
    await this.persist();
  }

  private async persist(): Promise<void> {
    const snapshot = JSON.stringify(this.db);
    this.chain = this.chain.then(() => AsyncStorage.setItem(STORAGE_KEY, snapshot));
    await this.chain;
    this.notify();
  }

  get loaded(): boolean {
    return this.ready;
  }

  get themeId(): ThemeId {
    return this.db.themeId;
  }

  get accent(): string | null {
    return this.db.accent;
  }

  get sessionUserId(): string | null {
    return this.db.sessionUserId;
  }

  userById(id: string): User | null {
    return this.db.users.find((user) => user.id === id) ?? null;
  }

  settingsFor(userId: string): UserSettings {
    return this.db.settings.find((item) => item.userId === userId) ?? defaultSettings(userId);
  }

  memoryFor(userId: string): MemoryState {
    return {
      places: this.db.places.filter((item) => item.userId === userId),
      visits: this.db.visits.filter((item) => item.userId === userId),
      photos: this.db.photos.filter((item) => item.userId === userId),
      trackPoints: this.db.trackPoints.filter((item) => item.userId === userId),
    };
  }

  async login(user: User): Promise<User> {
    await this.init();
    const existing = this.db.users.find(
      (item) => item.provider === user.provider && item.providerUserId === user.providerUserId,
    );
    const saved = existing ?? user;
    if (!existing) this.db.users = [...this.db.users, saved];
    if (!this.db.settings.some((item) => item.userId === saved.id)) {
      this.db.settings = [...this.db.settings, defaultSettings(saved.id)];
    }
    this.db.sessionUserId = saved.id;
    await this.persist();
    return saved;
  }

  async logout(): Promise<void> {
    await this.init();
    this.db.sessionUserId = null;
    await this.persist();
  }

  async updateSettings(next: UserSettings): Promise<void> {
    await this.init();
    const others = this.db.settings.filter((item) => item.userId !== next.userId);
    this.db.settings = [...others, next];
    await this.persist();
  }

  async replaceMemory(userId: string, memory: MemoryState): Promise<void> {
    await this.init();
    this.db.places = [...this.db.places.filter((item) => item.userId !== userId), ...memory.places];
    this.db.visits = [...this.db.visits.filter((item) => item.userId !== userId), ...memory.visits];
    this.db.photos = [...this.db.photos.filter((item) => item.userId !== userId), ...memory.photos];
    this.db.trackPoints = [
      ...this.db.trackPoints.filter((item) => item.userId !== userId),
      ...memory.trackPoints,
    ];
    await this.persist();
  }

  async clearUserMemory(userId: string): Promise<void> {
    await this.replaceMemory(userId, emptyMemory());
  }
}

export const repository = new Repository();

if (typeof localStorage !== 'undefined') {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    repository.hydrate(raw ? JSON.parse(raw) : null);
  } catch {
    // init() reads AsyncStorage if this snapshot cannot be parsed.
  }
}
