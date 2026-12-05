import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { repository } from '../data/repository';
import { recordTrackPoint } from '../domain/memory';

export const FOG_TRACK_TASK = 'inplace-fog-track';

async function ingest(locations: Location.LocationObject[]): Promise<void> {
  await repository.init();
  const userId = repository.sessionUserId;
  if (!userId) return;
  if (repository.settingsFor(userId).locationMode !== 'always') return;

  let memory = repository.memoryFor(userId);
  let changed = false;
  for (const location of locations) {
    const result = recordTrackPoint(memory, {
      userId,
      latitude: location.coords.latitude,
      longitude: location.coords.longitude,
      recordedAt: new Date(location.timestamp).toISOString(),
      accuracyM: location.coords.accuracy ?? null,
      mode: 'always',
    });
    memory = result.state;
    changed = changed || result.recorded;
  }
  if (changed) await repository.replaceMemory(userId, memory);
}

if (Platform.OS !== 'web' && !TaskManager.isTaskDefined(FOG_TRACK_TASK)) {
  TaskManager.defineTask(FOG_TRACK_TASK, async ({ data, error }) => {
    if (error || !data) return;
    const locations = (data as { locations?: Location.LocationObject[] }).locations ?? [];
    if (locations.length === 0) return;
    await ingest(locations);
  });
}

export async function enableBackgroundTracking(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const permission = await Location.requestBackgroundPermissionsAsync();
    if (!permission.granted) return false;
    const started = await Location.hasStartedLocationUpdatesAsync(FOG_TRACK_TASK);
    if (!started) {
      await Location.startLocationUpdatesAsync(FOG_TRACK_TASK, {
        accuracy: Location.Accuracy.Balanced,
        timeInterval: 60_000,
        distanceInterval: 50,
        deferredUpdatesInterval: 60_000,
        pausesUpdatesAutomatically: true,
        activityType: Location.ActivityType.Other,
        showsBackgroundLocationIndicator: true,
        foregroundService: {
          notificationTitle: 'inPlace',
          notificationBody: '이동 경로를 따라 안개를 걷고 있습니다.',
        },
      });
    }
    return true;
  } catch {
    return false;
  }
}

export async function stopBackgroundTracking(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const started = await Location.hasStartedLocationUpdatesAsync(FOG_TRACK_TASK);
    if (started) await Location.stopLocationUpdatesAsync(FOG_TRACK_TASK);
  } catch {
    // The task was never registered in this install.
  }
}
