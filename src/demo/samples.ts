import { DEFAULT_LATITUDE, DEFAULT_LONGITUDE } from '../domain/constants';
import type { IncomingPhoto } from '../domain/memory';

type Sample = {
  label: string;
  latitude: number;
  longitude: number;
  takenAt: string;
  color: string;
  textMemo?: string;
};

const SAMPLES: Sample[] = [
  { label: '성수 카페거리', latitude: DEFAULT_LATITUDE, longitude: DEFAULT_LONGITUDE, takenAt: '2026-03-02T02:10:00.000Z', color: '#2A2A2E', textMemo: '비 온 뒤 골목이 조용했다.' },
  { label: '성수 카페거리', latitude: DEFAULT_LATITUDE + 0.00012, longitude: DEFAULT_LONGITUDE + 0.00012, takenAt: '2026-03-02T02:28:00.000Z', color: '#3A2424' },
  { label: '서울숲', latitude: 37.5444, longitude: 127.0374, takenAt: '2026-03-18T05:40:00.000Z', color: '#24302A' },
  { label: '연남동', latitude: 37.5616, longitude: 126.9254, takenAt: '2026-04-09T08:15:00.000Z', color: '#2C2A33' },
  { label: '망원한강공원', latitude: 37.5552, longitude: 126.8947, takenAt: '2026-05-21T07:05:00.000Z', color: '#243038' },
  { label: '을지로', latitude: 37.566, longitude: 126.9912, takenAt: '2026-06-11T11:20:00.000Z', color: '#332E28' },
  { label: '익선동', latitude: 37.574, longitude: 126.9897, takenAt: '2026-07-02T06:45:00.000Z', color: '#2A2724' },
];

function photoUri(sample: Sample): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000">
    <rect width="100%" height="100%" fill="${sample.color}"/>
    <circle cx="400" cy="430" r="64" fill="#3F4A2C"/>
    <text x="400" y="620" text-anchor="middle" fill="#F4F4F5" font-size="40" font-family="sans-serif">${sample.label}</text>
    <text x="400" y="678" text-anchor="middle" fill="#A1A1AA" font-size="22" font-family="sans-serif">가져온 기억 · inPlace</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Unrated demo memories around Seoul. Re-importing is a no-op because the URIs are stable. */
export function sampleMemories(): IncomingPhoto[] {
  return SAMPLES.map((sample) => ({
    uri: photoUri(sample),
    latitude: sample.latitude,
    longitude: sample.longitude,
    takenAt: sample.takenAt,
    label: sample.label,
    textMemo: sample.textMemo ?? null,
  }));
}
