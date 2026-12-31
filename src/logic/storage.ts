import type { AppConfig, DailyHintLog, Lesson, Question, Records, SessionReport } from '../types';
import { defaultConfig, defaultLessons, defaultQuestions } from '../data/defaultQuestions';
import { getTodayKey, normalizeDailyHintLog } from './hints';

const STORAGE_KEYS = {
  lessons: 'math-quest-lessons-v2',
  questions: 'math-quest-questions-v2',
  config: 'math-quest-config-v2',
  records: 'math-quest-records-v2',
  history: 'math-quest-history-v2',
  hints: 'math-quest-hints-v2',
};

export const initialRecords: Records = {
  bestScore: 0,
  longestStreak: 0,
  totalQuestions: 0,
  totalFirstAttemptCorrect: 0,
  firstAttemptAccuracy: 0,
  totalHints: 0,
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadLessons(): Lesson[] {
  const stored = readJson<Lesson[] | null>(STORAGE_KEYS.lessons, null);
  if (Array.isArray(stored) && stored.length > 0) return stored;
  return defaultLessons;
}

export function saveLessons(lessons: Lesson[]): void {
  writeJson(STORAGE_KEYS.lessons, lessons);
}

export function loadQuestions(): Question[] {
  const stored = readJson<Question[] | null>(STORAGE_KEYS.questions, null);
  if (Array.isArray(stored) && stored.length > 0) return stored;
  return defaultQuestions;
}

export function saveQuestions(questions: Question[]): void {
  writeJson(STORAGE_KEYS.questions, questions);
}

export function loadConfig(): AppConfig {
  const stored = readJson<Partial<AppConfig> | null>(STORAGE_KEYS.config, null);
  if (!stored) return defaultConfig;
  return {
    scoring: {
      ...defaultConfig.scoring,
      ...(stored.scoring || {}),
      difficultyMultipliers: {
        ...defaultConfig.scoring.difficultyMultipliers,
        ...(stored.scoring?.difficultyMultipliers || {}),
      },
      streakTiers: stored.scoring?.streakTiers?.length
        ? stored.scoring.streakTiers
        : defaultConfig.scoring.streakTiers,
    },
    lesson: {
      ...defaultConfig.lesson,
      ...(stored.lesson || {}),
    },
  };
}

export function saveConfig(config: AppConfig): void {
  writeJson(STORAGE_KEYS.config, config);
}

export function loadRecords(): Records {
  const stored = readJson<Partial<Records> | null>(STORAGE_KEYS.records, null);
  if (!stored) return initialRecords;
  return {
    ...initialRecords,
    ...stored,
  };
}

export function saveRecords(records: Records): void {
  writeJson(STORAGE_KEYS.records, records);
}

export function loadHistory(): SessionReport[] {
  const stored = readJson<SessionReport[]>(STORAGE_KEYS.history, []);
  return Array.isArray(stored) ? stored : [];
}

export function saveHistory(history: SessionReport[]): void {
  writeJson(STORAGE_KEYS.history, history);
}

export function loadDailyHintLog(): DailyHintLog {
  const stored = readJson<DailyHintLog>(STORAGE_KEYS.hints, {
    date: getTodayKey(),
    used: 0,
  });
  return normalizeDailyHintLog(stored);
}

export function saveDailyHintLog(log: DailyHintLog): void {
  writeJson(STORAGE_KEYS.hints, normalizeDailyHintLog(log));
}
