import type { Rating, VisitSource } from '../domain/types';

export function formatCoord(latitude: number, longitude: number): string {
  const north = latitude >= 0 ? '북위' : '남위';
  const east = longitude >= 0 ? '동경' : '서경';
  return `${north} ${Math.abs(latitude).toFixed(4)} · ${east} ${Math.abs(longitude).toFixed(4)}`;
}

export function formatWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('ko-KR', {
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function ratingLabel(rating: Rating): string {
  if (rating === 'in') return '인';
  if (rating === 'out') return '아웃';
  return '평가 안 함';
}

export function sourceLabel(source: VisitSource): string {
  if (source === 'camera') return '사진';
  if (source === 'pin') return '핀';
  return '가져온 사진';
}
