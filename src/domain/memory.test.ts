import { describe, expect, it } from 'vitest';
import { PLACE_MATCH_RADIUS_M, TRACK_MIN_DISTANCE_M } from './constants';
import { encodeGeohash, haversineMeters, offsetMeters } from './geo';
import {
  emptyMemory,
  findNearestPlace,
  importGeotaggedPhotos,
  recordTrackPoint,
  recordTrackSegment,
  recordVisit,
  visitsForPlace,
} from './memory';
import type { IdFactory } from './types';

const origin = { latitude: 37.5447, longitude: 127.0558 };
const userId = 'user-a';
const otherId = 'user-b';

function ids(): IdFactory {
  let n = 0;
  return (prefix) => `${prefix}_${++n}`;
}

function base(over: Partial<Parameters<typeof recordVisit>[1]> = {}) {
  return {
    userId,
    latitude: origin.latitude,
    longitude: origin.longitude,
    source: 'pin' as const,
    explicitRating: 'unrated' as const,
    visitedAt: '2026-05-01T03:00:00.000Z',
    now: '2026-05-01T03:00:00.000Z',
    idFactory: ids(),
    ...over,
  };
}

describe('장소와 방문 기록', () => {
  it('좌표에 장소를 만들고 가게·여행은 비워 둡니다', () => {
    const state = recordVisit(emptyMemory(), base({ explicitRating: 'in', textMemo: '  커피가 좋았다  ' }));
    const place = state.places[0];
    expect(place).toMatchObject({
      userId,
      rating: 'in',
      storeId: null,
      visibility: 'private',
      label: null,
    });
    expect(place?.geohash).toHaveLength(8);
    expect(state.visits).toHaveLength(1);
    expect(state.visits[0]).toMatchObject({
      explicitRating: 'in',
      ratingAfter: 'in',
      textMemo: '커피가 좋았다',
      voiceMemoUri: null,
      tripId: null,
      visibility: 'private',
      source: 'pin',
    });
  });

  it('가까운 재방문은 같은 장소의 평가를 바꾸고 이전 기록은 남깁니다', () => {
    const idFactory = ids();
    const first = recordVisit(emptyMemory(), base({ explicitRating: 'in', textMemo: '처음', idFactory }));
    const nearby = offsetMeters(origin, 20, 0);
    const second = recordVisit(first, {
      ...base(),
      latitude: nearby.latitude,
      longitude: nearby.longitude,
      explicitRating: 'out',
      textMemo: '다시 가니 별로',
      visitedAt: '2026-06-01T03:00:00.000Z',
      now: '2026-06-01T03:00:00.000Z',
      idFactory,
    });

    expect(second.places).toHaveLength(1);
    expect(second.places[0]?.rating).toBe('out');
    expect(second.places[0]?.latitude).toBe(origin.latitude);
    expect(visitsForPlace(second, second.places[0]!.id)).toHaveLength(2);
    expect(second.visits[0]?.textMemo).toBe('처음');
    expect(second.visits[0]?.explicitRating).toBe('in');
    expect(second.visits[1]?.explicitRating).toBe('out');
    expect(second.visits[1]?.ratingAfter).toBe('out');
  });

  it('매칭 반경 밖의 기록은 새 장소가 됩니다', () => {
    const idFactory = ids();
    const first = recordVisit(emptyMemory(), base({ explicitRating: 'in', idFactory }));
    const far = offsetMeters(origin, PLACE_MATCH_RADIUS_M + 30, 0);
    const second = recordVisit(first, {
      ...base(),
      latitude: far.latitude,
      longitude: far.longitude,
      explicitRating: 'out',
      idFactory,
    });
    expect(second.places).toHaveLength(2);
    expect(haversineMeters(origin, far)).toBeGreaterThan(PLACE_MATCH_RADIUS_M);
  });

  it('평가 안 함으로 재방문하면 핀은 사라지지만 이력은 남습니다', () => {
    const idFactory = ids();
    const rated = recordVisit(emptyMemory(), base({ explicitRating: 'in', idFactory }));
    const cleared = recordVisit(rated, {
      ...base(),
      explicitRating: 'unrated',
      visitedAt: '2026-07-01T03:00:00.000Z',
      now: '2026-07-01T03:00:00.000Z',
      idFactory,
    });
    expect(cleared.places[0]?.rating).toBe('unrated');
    expect(cleared.visits).toHaveLength(2);
  });

  it('빈 메모는 저장하지 않습니다', () => {
    const state = recordVisit(emptyMemory(), base({ textMemo: '   ' }));
    expect(state.visits[0]?.textMemo).toBeNull();
  });

  it('다른 사용자의 장소와는 합치지 않습니다', () => {
    const idFactory = ids();
    const theirs = recordVisit(emptyMemory(), base({ userId: otherId, explicitRating: 'in', idFactory }));
    const mine = recordVisit(theirs, base({ explicitRating: 'out', idFactory }));
    expect(mine.places).toHaveLength(2);
    expect(findNearestPlace(mine.places, userId, origin.latitude, origin.longitude, 10)?.userId).toBe(userId);
  });

  it('잘못된 좌표는 거절합니다', () => {
    expect(() => recordVisit(emptyMemory(), base({ latitude: 120 }))).toThrow(/좌표/);
  });
});

describe('사진 가져오기', () => {
  it('가져온 사진은 평가 없는 기억이고 기존 인 평가를 지우지 않습니다', () => {
    const idFactory = ids();
    const rated = recordVisit(emptyMemory(), base({ explicitRating: 'in', idFactory }));
    const imported = importGeotaggedPhotos(rated, {
      userId,
      now: '2026-08-01T00:00:00.000Z',
      idFactory,
      photos: [
        {
          uri: 'lib://1',
          latitude: origin.latitude,
          longitude: origin.longitude,
          takenAt: '2026-04-01T01:00:00.000Z',
          label: '성수',
        },
      ],
    });
    expect(imported.addedPhotos).toBe(1);
    expect(imported.addedPlaces).toBe(0);
    expect(imported.state.places[0]?.rating).toBe('in');
    expect(imported.state.visits.at(-1)?.explicitRating).toBeNull();
    expect(imported.state.visits.at(-1)?.source).toBe('photo_import');
  });

  it('두 시간 안의 가까운 사진은 한 방문에 붙이고, 다시 가져오면 건너뜁니다', () => {
    const idFactory = ids();
    const near = offsetMeters(origin, 15, 0);
    const first = importGeotaggedPhotos(emptyMemory(), {
      userId,
      now: '2026-08-02T00:00:00.000Z',
      idFactory,
      photos: [
        { uri: 'lib://a', ...origin, takenAt: '2026-08-01T01:00:00.000Z', label: '성수' },
        { uri: 'lib://b', ...near, takenAt: '2026-08-01T01:20:00.000Z' },
        { uri: 'lib://a', ...origin, takenAt: '2026-08-01T01:00:00.000Z' },
      ],
    });
    expect(first.addedPlaces).toBe(1);
    expect(first.addedPhotos).toBe(2);
    expect(first.state.visits).toHaveLength(1);
    expect(first.state.places[0]?.label).toBe('성수');

    const later = offsetMeters(origin, 10, 0);
    const second = importGeotaggedPhotos(first.state, {
      userId,
      now: '2026-08-02T00:00:00.000Z',
      idFactory,
      photos: [{ uri: 'lib://c', ...later, takenAt: '2026-08-01T05:30:00.000Z' }],
    });
    expect(second.addedPhotos).toBe(1);
    expect(second.state.visits.filter((visit) => visit.source === 'photo_import')).toHaveLength(2);
  });
});

describe('이동 경로', () => {
  it('항상 모드에서만, 최소 거리 이상 움직였을 때 기록합니다', () => {
    const idFactory = ids();
    const skipped = recordTrackPoint(emptyMemory(), {
      userId,
      ...origin,
      recordedAt: '2026-09-01T00:00:00.000Z',
      accuracyM: 20,
      mode: 'while_using',
      idFactory,
    });
    expect(skipped.recorded).toBe(false);

    const first = recordTrackPoint(emptyMemory(), {
      userId,
      ...origin,
      recordedAt: '2026-09-01T00:00:00.000Z',
      accuracyM: 20,
      mode: 'always',
      idFactory,
    });
    const close = offsetMeters(origin, TRACK_MIN_DISTANCE_M - 10, 0);
    const second = recordTrackPoint(first.state, {
      userId,
      ...close,
      recordedAt: '2026-09-01T00:01:00.000Z',
      accuracyM: 20,
      mode: 'always',
      idFactory,
    });
    expect(second.recorded).toBe(false);
    expect(second.state.trackPoints).toHaveLength(1);
  });

  it('짧은 이동은 경로를 채우고, 먼 순간이동은 도착점만 남깁니다', () => {
    const idFactory = ids();
    const start = recordTrackPoint(emptyMemory(), {
      userId,
      ...origin,
      recordedAt: '2026-09-01T00:00:00.000Z',
      accuracyM: null,
      mode: 'always',
      idFactory,
    }).state;
    const walked = offsetMeters(origin, 180, 0);
    const filled = recordTrackSegment(start, {
      userId,
      from: origin,
      to: walked,
      mode: 'always',
      recordedAt: '2026-09-01T00:10:00.000Z',
      idFactory,
    });
    expect(filled.trackPoints.length).toBeGreaterThan(2);

    const jump = offsetMeters(origin, 2000, 0);
    const teleported = recordTrackSegment(filled, {
      userId,
      from: walked,
      to: jump,
      mode: 'always',
      recordedAt: '2026-09-01T00:20:00.000Z',
      idFactory,
    });
    const added = teleported.trackPoints.length - filled.trackPoints.length;
    expect(added).toBe(1);

    const unchanged = recordTrackSegment(teleported, {
      userId,
      from: jump,
      to: offsetMeters(jump, 30, 0),
      mode: 'while_using',
      recordedAt: '2026-09-01T00:30:00.000Z',
      idFactory,
    });
    expect(unchanged.trackPoints).toHaveLength(teleported.trackPoints.length);
  });
});

describe('지오해시', () => {
  it('알려진 좌표의 지오해시를 만듭니다', () => {
    expect(encodeGeohash(57.64911, 10.40744, 8)).toBe('u4pruydq');
    expect(encodeGeohash(57.64911, 10.40744, 9)).toBe('u4pruydqq');
  });

  it('위도 1도는 약 111km입니다', () => {
    const distance = haversineMeters(origin, { latitude: origin.latitude + 1, longitude: origin.longitude });
    expect(distance).toBeGreaterThan(110_000);
    expect(distance).toBeLessThan(112_000);
  });
});
