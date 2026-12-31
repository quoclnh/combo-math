import { makeFunctionReference } from 'convex/server';
import type { AppConfig, DailyHintLog, Lesson, Question, Records, SessionReport } from '../types';

export const convexApi = {
  lessons: {
    list: makeFunctionReference<'query', Record<string, never>, Lesson[]>('lessons:list'),
    upsert: makeFunctionReference<'mutation', { lesson: Lesson }, string>('lessons:upsert'),
    remove: makeFunctionReference<'mutation', { lessonId: string }, { deleted: boolean }>(
      'lessons:remove'
    ),
    replaceAll: makeFunctionReference<'mutation', { lessons: Lesson[] }, { count: number }>(
      'lessons:replaceAll'
    ),
    seedIfEmpty: makeFunctionReference<
      'mutation',
      { lessons: Lesson[] },
      { seeded: boolean; count?: number }
    >('lessons:seedIfEmpty'),
  },
  questions: {
    list: makeFunctionReference<'query', Record<string, never>, Question[]>('questions:list'),
    listByLesson: makeFunctionReference<'query', { lessonId: string }, Question[]>(
      'questions:listByLesson'
    ),
    replaceAll: makeFunctionReference<'mutation', { questions: Question[] }, { count: number }>(
      'questions:replaceAll'
    ),
    backfillLessonIds: makeFunctionReference<
      'mutation',
      { mapping: { id: string; lessonId: string }[] },
      { updated: number }
    >('questions:backfillLessonIds'),
    seedIfEmpty: makeFunctionReference<
      'mutation',
      { questions: Question[] },
      { seeded: boolean; count?: number }
    >('questions:seedIfEmpty'),
  },
  config: {
    get: makeFunctionReference<'query', Record<string, never>, AppConfig | null>('config:get'),
    save: makeFunctionReference<'mutation', { config: AppConfig }, string>('config:save'),
  },
  sessions: {
    getRecords: makeFunctionReference<'query', Record<string, never>, Records | null>(
      'sessions:getRecords'
    ),
    listHistory: makeFunctionReference<'query', { limit?: number }, SessionReport[]>(
      'sessions:listHistory'
    ),
    recordSession: makeFunctionReference<'mutation', { report: SessionReport }, Records>(
      'sessions:recordSession'
    ),
    getDailyHintLog: makeFunctionReference<'query', { date: string }, DailyHintLog>(
      'sessions:getDailyHintLog'
    ),
    saveDailyHintLog: makeFunctionReference<'mutation', DailyHintLog, DailyHintLog>(
      'sessions:saveDailyHintLog'
    ),
  },
};

export const CONVEX_URL: string = (import.meta.env.VITE_CONVEX_URL || '').trim();
export const isConvexConfigured = Boolean(CONVEX_URL);
