import { IN_COLOR_INNER_M, IN_COLOR_OUTER_M, VISITED_RADIUS_M } from './constants';
import { haversineMeters } from './geo';
import type { LatLng, LocationMode, MemoryState, PinFilter, Rating } from './types';

export type FogCircle = LatLng & { radiusM: number };

export type ColorHalo = LatLng & {
  placeId: string;
  innerM: number;
  outerM: number;
};

export type FogPin = LatLng & {
  placeId: string;
  rating: Extract<Rating, 'in' | 'out'>;
};

export type FogModel = {
  visited: FogCircle[];
  halos: ColorHalo[];
  pins: FogPin[];
};

export function buildFogModel(
  state: MemoryState,
  userId: string,
  mode: LocationMode,
  filter: PinFilter,
): FogModel {
  const visited: FogCircle[] = [];

  for (const visit of state.visits) {
    if (visit.userId !== userId) continue;
    visited.push({ latitude: visit.latitude, longitude: visit.longitude, radiusM: VISITED_RADIUS_M });
  }
  for (const photo of state.photos) {
    if (photo.userId !== userId) continue;
    visited.push({ latitude: photo.latitude, longitude: photo.longitude, radiusM: VISITED_RADIUS_M });
  }
  if (mode === 'always') {
    for (const point of state.trackPoints) {
      if (point.userId !== userId) continue;
      visited.push({ latitude: point.latitude, longitude: point.longitude, radiusM: VISITED_RADIUS_M });
    }
  }

  const halos: ColorHalo[] = [];
  const pins: FogPin[] = [];
  for (const place of state.places) {
    if (place.userId !== userId) continue;
    if (place.rating === 'in') {
      halos.push({
        placeId: place.id,
        latitude: place.latitude,
        longitude: place.longitude,
        innerM: IN_COLOR_INNER_M,
        outerM: IN_COLOR_OUTER_M,
      });
    }
    if (place.rating !== 'in' && place.rating !== 'out') continue;
    if (filter === 'in' && place.rating !== 'in') continue;
    if (filter === 'out' && place.rating !== 'out') continue;
    pins.push({
      placeId: place.id,
      latitude: place.latitude,
      longitude: place.longitude,
      rating: place.rating,
    });
  }

  return { visited, halos, pins };
}

export function isRevealed(point: LatLng, model: FogModel): boolean {
  for (const circle of model.visited) {
    if (haversineMeters(point, circle) <= circle.radiusM) return true;
  }
  for (const halo of model.halos) {
    if (haversineMeters(point, halo) <= halo.outerM) return true;
  }
  return false;
}

/** 1 = full color, 0 = no color (grayscale or fog). Overlapping halos keep the stronger color. */
export function colorStrengthAt(point: LatLng, model: FogModel): number {
  let strength = 0;
  for (const halo of model.halos) {
    const distance = haversineMeters(point, halo);
    if (distance >= halo.outerM) continue;
    if (distance <= halo.innerM) return 1;
    const span = halo.outerM - halo.innerM;
    const value = span <= 0 ? 1 : 1 - (distance - halo.innerM) / span;
    if (value > strength) strength = value;
  }
  return strength;
}
