import type { DailyHintLog, HintUsageType, ScoringConfig } from '../types';
import { defaultConfig } from '../data/defaultQuestions';

export function getTodayKey(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function normalizeDailyHintLog(log: DailyHintLog | null | undefined): DailyHintLog {
  const today = getTodayKey();
  if (!log || log.date !== today) {
    return { date: today, used: 0 };
  }
  return { date: today, used: Math.max(0, Number(log.used) || 0) };
}

export function getFreeHintsRemaining(
  log: DailyHintLog,
  config: ScoringConfig = defaultConfig.scoring
): number {
  const normalized = normalizeDailyHintLog(log);
  return Math.max(0, config.freeDailyHints - normalized.used);
}

export function consumeHint(
  log: DailyHintLog,
  config: ScoringConfig = defaultConfig.scoring
): { nextLog: DailyHintLog; hintType: HintUsageType } {
  const normalized = normalizeDailyHintLog(log);
  const nextUsed = normalized.used + 1;
  const hintType: HintUsageType = nextUsed <= config.freeDailyHints ? 'free' : 'paid';
  return {
    nextLog: { date: normalized.date, used: nextUsed },
    hintType,
  };
}

/**
 * Computes score delta and next streak according to PRODUCT_SPEC.md §6 & §7:
 * - Retry (2nd attempt): never awards points and never recovers streak.
 * - Incorrect answer: resets streak to 0, never deducts already-earned points (except 3rd+ hint penalty).
 * - Correct with no hint (1st attempt): increments streak, awards base * diff * streak(newStreak).
 * - Correct with free hint (1st/2nd daily hint, 1st attempt): does NOT increase streak, awards normal points using current streak.
 * - Paid hint (3rd+ daily hint): question is unscored (0 points) and deducts extraHintPenalty (10 pts);
 *   correct answer keeps streak unchanged (does not increase), incorrect answer resets streak to 0.
 */
export function evaluateAttemptOutcome(params: {
  isCorrect: boolean;
  isFirstAttempt: boolean;
  hintType: HintUsageType;
  currentStreak: number;
  currentScore: number;
  calculateEarnedPoints: (streakForMultiplier: number) => number;
  extraHintPenalty: number;
}): {
  pointsDelta: number;
  nextScore: number;
  nextStreak: number;
} {
  const {
    isCorrect,
    isFirstAttempt,
    hintType,
    currentStreak,
    currentScore,
    calculateEarnedPoints,
    extraHintPenalty,
  } = params;

  // Retry never recovers score or streak
  if (!isFirstAttempt) {
    return {
      pointsDelta: 0,
      nextScore: currentScore,
      nextStreak: 0,
    };
  }

  // Paid hint (3rd+ hint): unscored, deducts penalty (clamped at 0 so score isn't negative)
  if (hintType === 'paid') {
    const deducted = Math.min(currentScore, extraHintPenalty);
    const nextScore = currentScore - deducted;
    const nextStreak = isCorrect ? currentStreak : 0;
    return {
      pointsDelta: -extraHintPenalty,
      nextScore,
      nextStreak,
    };
  }

  // Incorrect on first attempt (no hint or free hint)
  if (!isCorrect) {
    return {
      pointsDelta: 0,
      nextScore: currentScore,
      nextStreak: 0,
    };
  }

  // Correct on first attempt with free hint: earns normal points, streak does NOT increase
  if (hintType === 'free') {
    const earned = calculateEarnedPoints(currentStreak);
    return {
      pointsDelta: earned,
      nextScore: currentScore + earned,
      nextStreak: currentStreak,
    };
  }

  // Correct on first attempt with no hint: increments streak, earns points using new streak
  const nextStreak = currentStreak + 1;
  const earned = calculateEarnedPoints(nextStreak);
  return {
    pointsDelta: earned,
    nextScore: currentScore + earned,
    nextStreak,
  };
}
