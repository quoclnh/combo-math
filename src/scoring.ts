import type { Difficulty } from './data';

export const difficultyMultipliers: Record<Difficulty, number> = { easy: 1, medium: 1.5, hard: 2 };
export const basePoints = 10;

export function getStreakMultiplier(streak: number): number {
  if (streak >= 10) return 2;
  if (streak >= 8) return 1.8;
  if (streak >= 6) return 1.6;
  if (streak >= 4) return 1.4;
  if (streak >= 2) return 1.2;
  return 1;
}

export function calculatePoints(difficulty: Difficulty, streak: number): number {
  return Math.round(basePoints * difficultyMultipliers[difficulty] * getStreakMultiplier(streak));
}

export function normalizeAnswer(value: string): string {
  return value.trim().toLocaleLowerCase('vi-VN').replace(/\s+/g, '');
}

export function answersMatch(value: string, answer: string, alternatives: string[] = []): boolean {
  const normalizedValue = normalizeAnswer(value).replace(',', '.');
  return [answer, ...alternatives].some((item) => normalizeAnswer(item).replace(',', '.') === normalizedValue);
}
