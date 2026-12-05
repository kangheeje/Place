import type { LatLng } from './types';

const EARTH_RADIUS_M = 6_371_000;
const BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz';

export function isValidLatLng(latitude: number, longitude: number): boolean {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

export function haversineMeters(a: LatLng, b: LatLng): number {
  const φ1 = (a.latitude * Math.PI) / 180;
  const φ2 = (b.latitude * Math.PI) / 180;
  const Δφ = ((b.latitude - a.latitude) * Math.PI) / 180;
  const Δλ = ((b.longitude - a.longitude) * Math.PI) / 180;
  const sinΔφ = Math.sin(Δφ / 2);
  const sinΔλ = Math.sin(Δλ / 2);
  const h = sinΔφ * sinΔφ + Math.cos(φ1) * Math.cos(φ2) * sinΔλ * sinΔλ;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Point at `distanceM` along `bearingDeg` (0 = north). Inverse of haversine for tests and short walks. */
export function destination(origin: LatLng, bearingDeg: number, distanceM: number): LatLng {
  const radius = 6_371_000;
  const δ = distanceM / radius;
  const θ = (bearingDeg * Math.PI) / 180;
  const φ1 = (origin.latitude * Math.PI) / 180;
  const λ1 = (origin.longitude * Math.PI) / 180;
  const φ2 = Math.asin(Math.sin(φ1) * Math.cos(δ) + Math.cos(φ1) * Math.sin(δ) * Math.cos(θ));
  const λ2 =
    λ1 +
    Math.atan2(Math.sin(θ) * Math.sin(δ) * Math.cos(φ1), Math.cos(δ) - Math.sin(φ1) * Math.sin(φ2));
  return { latitude: (φ2 * 180) / Math.PI, longitude: (((λ2 * 180) / Math.PI + 540) % 360) - 180 };
}

export function offsetMeters(origin: LatLng, northM: number, eastM: number): LatLng {
  const dLat = northM / 111_320;
  const cos = Math.cos((origin.latitude * Math.PI) / 180);
  const dLng = eastM / (111_320 * (Math.abs(cos) < 1e-6 ? 1e-6 : cos));
  return {
    latitude: origin.latitude + dLat,
    longitude: origin.longitude + dLng,
  };
}

/** Great-circle-ish linear interpolation. Accurate enough inside one city. */
export function interpolate(a: LatLng, b: LatLng, t: number): LatLng {
  const clamped = Math.min(1, Math.max(0, t));
  return {
    latitude: a.latitude + (b.latitude - a.latitude) * clamped,
    longitude: a.longitude + (b.longitude - a.longitude) * clamped,
  };
}

/** Points spaced along the segment, excluding the start and including the end. */
export function pointsAlong(from: LatLng, to: LatLng, spacingM: number): LatLng[] {
  if (spacingM <= 0) return [to];
  const distance = haversineMeters(from, to);
  if (distance < spacingM) return [to];
  const steps = Math.floor(distance / spacingM);
  const points: LatLng[] = [];
  for (let i = 1; i <= steps; i += 1) {
    points.push(interpolate(from, to, (i * spacingM) / distance));
  }
  const last = points[points.length - 1];
  if (!last || haversineMeters(last, to) > 5) points.push(to);
  return points;
}

export function encodeGeohash(latitude: number, longitude: number, precision = 8): string {
  let latMin = -90;
  let latMax = 90;
  let lngMin = -180;
  let lngMax = 180;
  let hash = '';
  let bit = 0;
  let value = 0;
  let even = true;

  while (hash.length < precision) {
    if (even) {
      const mid = (lngMin + lngMax) / 2;
      if (longitude >= mid) {
        value = (value << 1) + 1;
        lngMin = mid;
      } else {
        value <<= 1;
        lngMax = mid;
      }
    } else {
      const mid = (latMin + latMax) / 2;
      if (latitude >= mid) {
        value = (value << 1) + 1;
        latMin = mid;
      } else {
        value <<= 1;
        latMax = mid;
      }
    }
    even = !even;
    bit += 1;
    if (bit === 5) {
      hash += BASE32[value];
      bit = 0;
      value = 0;
    }
  }
  return hash;
}

export function createId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
