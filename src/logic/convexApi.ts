import { makeFunctionReference } from 'convex/server';
import type { AppConfig, DailyHintLog, Question, Records, SessionReport } from '../types';

export const convexApi = {
  questions: {
    list: makeFunctionReference<'query', Record<string, never>, Question[]>('questions:list'),
    replaceAll: makeFunctionReference<'mutation', { questions: Question[] }, { count: number }>(
      'questions:replaceAll'
    ),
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
