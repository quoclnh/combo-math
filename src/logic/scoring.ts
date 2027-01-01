import type { Difficulty, Question, ScoringConfig } from '../types';
import { defaultConfig } from '../data/defaultQuestions';

export function getStreakMultiplier(
  streak: number,
  config: ScoringConfig = defaultConfig.scoring
): number {
  const sorted = [...config.streakTiers].sort((a, b) => b.minStreak - a.minStreak);
  const tier = sorted.find((item) => streak >= item.minStreak);
  return tier ? tier.multiplier : 1;
}

export function calculatePoints(
  difficulty: Difficulty,
  streakAfterAnswer: number,
  config: ScoringConfig = defaultConfig.scoring
): number {
  const diffMult = config.difficultyMultipliers[difficulty] ?? 1;
  const streakMult = getStreakMultiplier(streakAfterAnswer, config);
  return Math.round(config.basePoints * diffMult * streakMult);
}

export function normalizeAnswer(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase('vi-VN')
    .replace(/\s+/g, ' ')
    .replace(/,/g, '.');
}

function normalizeCompact(value: string): string {
  return normalizeAnswer(value).replace(/\s+/g, '');
}

export function answersMatch(
  value: string,
  answer: string,
  alternatives: string[] = []
): boolean {
  const userNorm = normalizeAnswer(value);
  const userCompact = normalizeCompact(value);
  if (!userCompact) return false;

  return [answer, ...alternatives].some((candidate) => {
    const candNorm = normalizeAnswer(candidate);
    const candCompact = normalizeCompact(candidate);
    return candNorm === userNorm || candCompact === userCompact;
  });
}

export function checkQuestionAnswer(
  question: Question,
  submittedValue: string
): boolean {
  if (question.category === 'matching') {
    const expectedPairs = (question.pairs && question.pairs.length > 0)
      ? question.pairs.map((p) => `${normalizeCompact(p.left)}=${normalizeCompact(p.right)}`).sort()
      : question.answer
          .split('|')
          .map((item) => normalizeCompact(item))
          .filter(Boolean)
          .sort();

    const actualPairs = submittedValue
      .split('|')
      .map((item) => normalizeCompact(item))
      .filter(Boolean)
      .sort();

    if (expectedPairs.length === 0 || expectedPairs.length !== actualPairs.length) {
      return false;
    }
    return expectedPairs.every((pair, idx) => pair === actualPairs[idx]);
  }

  if (question.category === 'sorting') {
    const normalizeList = (str: string) =>
      str
        .split('|')
        .map((part) => normalizeCompact(part))
        .filter(Boolean)
        .join('|');
    const actual = normalizeList(submittedValue);
    return [question.answer, ...(question.alternatives || [])].some(
      (candidate) => normalizeList(candidate) === actual
    );
  }

  return answersMatch(submittedValue, question.answer, question.alternatives);
}

export function formatReadableAnswer(question: Question): string {
  if (question.category === 'matching' && question.pairs?.length) {
    return question.pairs.map((p) => `${p.left} → ${p.right}`).join('  ·  ');
  }
  if (question.category === 'sorting') {
    return question.answer.split('|').join('  →  ');
  }
  return question.answer;
}

/**
 * Validates that answers (including alternatives) match the configured options
 * for "multiple-choice" (Trắc nghiệm) and "sorting" (Sắp xếp số) questions.
 * Returns a Vietnamese error message when invalid, or null when valid.
 */
export function validateQuestionAnswerOptions(question: Pick<Question, 'category' | 'answer' | 'options' | 'alternatives'>): string | null {
  const { category } = question;
  if (category !== 'multiple-choice' && category !== 'sorting') return null;

  const cleanOptions = (question.options || []).map((opt) => opt.trim()).filter(Boolean);
  const answer = question.answer.trim();
  const alternatives = (question.alternatives || []).map((alt) => alt.trim()).filter(Boolean);

  if (cleanOptions.length < 2) {
    return 'Vui lòng nhập ít nhất 2 lựa chọn.';
  }

  if (!answer) {
    return 'Vui lòng nhập đáp án đúng.';
  }

  if (category === 'multiple-choice') {
    const matchesOption = (candidate: string) =>
      cleanOptions.some((opt) => answersMatch(candidate, opt));

    if (!matchesOption(answer)) {
      return `Đáp án đúng "${answer}" phải trùng với một trong các lựa chọn.`;
    }
    const badAlt = alternatives.find((alt) => !matchesOption(alt));
    if (badAlt) {
      return `Đáp án thay thế "${badAlt}" phải trùng với một trong các lựa chọn.`;
    }
    return null;
  }

  // category === 'sorting': answer & alternatives are "|" separated lists matching the option cards
  const checkSortingCandidate = (candidate: string, label: string): string | null => {
    const parts = candidate.split('|').map((p) => p.trim()).filter(Boolean);
    if (parts.length !== cleanOptions.length) {
      return `${label} "${candidate}" phải chứa đủ ${cleanOptions.length} thẻ tương ứng với các lựa chọn (ngăn cách bằng dấu |).`;
    }
    const remaining = [...cleanOptions];
    for (const part of parts) {
      const matchIdx = remaining.findIndex((opt) => answersMatch(part, opt));
      if (matchIdx === -1) {
        return `${label} có thẻ "${part}" không khớp với bất kỳ lựa chọn nào.`;
      }
      remaining.splice(matchIdx, 1);
    }
    return null;
  };

  const mainErr = checkSortingCandidate(answer, 'Đáp án đúng');
  if (mainErr) return mainErr;

  for (const alt of alternatives) {
    const altErr = checkSortingCandidate(alt, 'Đáp án thay thế');
    if (altErr) return altErr;
  }

  return null;
}
