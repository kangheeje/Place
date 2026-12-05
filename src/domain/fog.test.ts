import { describe, expect, it } from 'vitest';
import { IN_COLOR_INNER_M, IN_COLOR_OUTER_M, VISITED_RADIUS_M } from './constants';
import { buildFogModel, colorStrengthAt, isRevealed } from './fog';
import { destination, offsetMeters } from './geo';
import { emptyMemory, importGeotaggedPhotos, recordTrackPoint, recordVisit } from './memory';
import type { IdFactory, MemoryState } from './types';

const origin = { latitude: 37.5447, longitude: 127.0558 };
const userId = 'user-a';

function ids(): IdFactory {
  let n = 0;
  return (prefix) => `${prefix}_${++n}`;
}

function visit(state: MemoryState, rating: 'in' | 'out' | 'unrated', at = origin) {
  return recordVisit(state, {
    userId,
    latitude: at.latitude,
    longitude: at.longitude,
    source: 'pin',
    explicitRating: rating,
    visitedAt: '2026-05-01T00:00:00.000Z',
    now: '2026-05-01T00:00:00.000Z',
    idFactory: ids(),
  });
}

describe('안개 모델', () => {
  it('기록이 없으면 안개만 있습니다', () => {
    const model = buildFogModel(emptyMemory(), userId, 'while_using', 'all');
    expect(model.visited).toEqual([]);
    expect(model.halos).toEqual([]);
    expect(model.pins).toEqual([]);
    expect(isRevealed(origin, model)).toBe(false);
  });

  it('가져온 사진은 안개만 걷고 핀과 색은 만들지 않습니다', () => {
    const imported = importGeotaggedPhotos(emptyMemory(), {
      userId,
      now: '2026-05-02T00:00:00.000Z',
      idFactory: ids(),
      photos: [{ uri: 'lib://1', ...origin, takenAt: '2026-05-01T00:00:00.000Z' }],
    }).state;
    const model = buildFogModel(imported, userId, 'while_using', 'all');
    expect(model.pins).toEqual([]);
    expect(model.halos).toEqual([]);
    expect(isRevealed(origin, model)).toBe(true);
    expect(colorStrengthAt(origin, model)).toBe(0);
    expect(isRevealed(offsetMeters(origin, VISITED_RADIUS_M + 5, 0), model)).toBe(false);
  });

  it('인 핀은 빨강이고 100m 안에서 색이 살아납니다', () => {
    const model = buildFogModel(visit(emptyMemory(), 'in'), userId, 'while_using', 'all');
    expect(model.pins).toEqual([expect.objectContaining({ rating: 'in' })]);
    expect(model.halos[0]).toMatchObject({ innerM: IN_COLOR_INNER_M, outerM: IN_COLOR_OUTER_M });
    expect(colorStrengthAt(destination(origin, 0, 30), model)).toBe(1);
    const mid = colorStrengthAt(destination(origin, 0, (IN_COLOR_INNER_M + IN_COLOR_OUTER_M) / 2), model);
    expect(mid).toBeGreaterThan(0.45);
    expect(mid).toBeLessThan(0.55);
    expect(colorStrengthAt(destination(origin, 0, IN_COLOR_OUTER_M), model)).toBeCloseTo(0, 5);
    expect(colorStrengthAt(destination(origin, 0, IN_COLOR_OUTER_M + 20), model)).toBe(0);
    expect(isRevealed(destination(origin, 0, 90), model)).toBe(true);
  });

  it('아웃 핀은 검게 남고 그 자리는 회색입니다', () => {
    const model = buildFogModel(visit(emptyMemory(), 'out'), userId, 'while_using', 'all');
    expect(model.pins).toEqual([expect.objectContaining({ rating: 'out' })]);
    expect(model.halos).toEqual([]);
    expect(isRevealed(origin, model)).toBe(true);
    expect(colorStrengthAt(origin, model)).toBe(0);
  });

  it('평가 안 함은 핀이 없고, 인을 아웃으로 바꾸면 색이 사라집니다', () => {
    const unrated = buildFogModel(visit(emptyMemory(), 'unrated'), userId, 'while_using', 'all');
    expect(unrated.pins).toEqual([]);
    expect(isRevealed(origin, unrated)).toBe(true);

    const idFactory = ids();
    const inn = recordVisit(emptyMemory(), {
      userId,
      ...origin,
      source: 'pin',
      explicitRating: 'in',
      visitedAt: '2026-05-01T00:00:00.000Z',
      now: '2026-05-01T00:00:00.000Z',
      idFactory,
    });
    const out = recordVisit(inn, {
      userId,
      ...origin,
      source: 'pin',
      explicitRating: 'out',
      visitedAt: '2026-06-01T00:00:00.000Z',
      now: '2026-06-01T00:00:00.000Z',
      idFactory,
    });
    const model = buildFogModel(out, userId, 'while_using', 'all');
    expect(model.halos).toEqual([]);
    expect(model.pins[0]?.rating).toBe('out');
    expect(out.visits).toHaveLength(2);
  });

  it('필터는 핀만 가리고 색과 안개는 그대로입니다', () => {
    const idFactory = ids();
    const inn = recordVisit(emptyMemory(), {
      userId,
      ...origin,
      source: 'pin',
      explicitRating: 'in',
      visitedAt: '2026-05-01T00:00:00.000Z',
      now: '2026-05-01T00:00:00.000Z',
      idFactory,
    });
    const other = offsetMeters(origin, 250, 0);
    const both = recordVisit(inn, {
      userId,
      ...other,
      source: 'pin',
      explicitRating: 'out',
      visitedAt: '2026-05-02T00:00:00.000Z',
      now: '2026-05-02T00:00:00.000Z',
      idFactory,
    });
    const all = buildFogModel(both, userId, 'while_using', 'all');
    const onlyIn = buildFogModel(both, userId, 'while_using', 'in');
    const onlyOut = buildFogModel(both, userId, 'while_using', 'out');
    expect(all.pins.map((pin) => pin.rating).sort()).toEqual(['in', 'out']);
    expect(onlyIn.pins.map((pin) => pin.rating)).toEqual(['in']);
    expect(onlyOut.pins.map((pin) => pin.rating)).toEqual(['out']);
    expect(onlyOut.halos).toHaveLength(1);
    expect(isRevealed(origin, onlyOut)).toBe(true);
  });

  it('항상 모드만 이동 경로로 안개를 걷습니다', () => {
    const tracked = recordTrackPoint(emptyMemory(), {
      userId,
      ...origin,
      recordedAt: '2026-05-01T00:00:00.000Z',
      accuracyM: 30,
      mode: 'always',
      idFactory: ids(),
    }).state;
    const always = buildFogModel(tracked, userId, 'always', 'all');
    const whileUsing = buildFogModel(tracked, userId, 'while_using', 'all');
    expect(always.visited).toHaveLength(1);
    expect(always.pins).toEqual([]);
    expect(isRevealed(origin, always)).toBe(true);
    expect(whileUsing.visited).toEqual([]);
    expect(isRevealed(origin, whileUsing)).toBe(false);
  });

  it('다른 사용자의 기록은 지도에 섞지 않습니다', () => {
    const theirs = recordVisit(emptyMemory(), {
      userId: 'someone-else',
      ...origin,
      source: 'pin',
      explicitRating: 'in',
      visitedAt: '2026-05-01T00:00:00.000Z',
      now: '2026-05-01T00:00:00.000Z',
      idFactory: ids(),
    });
    const model = buildFogModel(theirs, userId, 'always', 'all');
    expect(model.pins).toEqual([]);
    expect(model.visited).toEqual([]);
  });

  it('겹친 인 핀은 더 강한 색을 택합니다', () => {
    const idFactory = ids();
    const first = recordVisit(emptyMemory(), {
      userId,
      ...origin,
      source: 'pin',
      explicitRating: 'in',
      visitedAt: '2026-05-01T00:00:00.000Z',
      now: '2026-05-01T00:00:00.000Z',
      idFactory,
    });
    const secondAt = offsetMeters(origin, 80, 0);
    const second = recordVisit(first, {
      userId,
      ...secondAt,
      source: 'pin',
      explicitRating: 'in',
      visitedAt: '2026-05-03T00:00:00.000Z',
      now: '2026-05-03T00:00:00.000Z',
      idFactory,
    });
    const model = buildFogModel(second, userId, 'while_using', 'all');
    expect(colorStrengthAt(secondAt, model)).toBe(1);
    expect(colorStrengthAt(offsetMeters(origin, 200, 0), model)).toBe(0);
  });
});
