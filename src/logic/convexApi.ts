import { makeFunctionReference } from 'convex/server';
import type {
  AppConfig,
  DailyHintLog,
  IkmcAttempt,
  IkmcExam,
  IkmcQuestion,
  Lesson,
  Question,
  Records,
  SessionReport,
} from '../types';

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
  ikmc: {
    listExams: makeFunctionReference<'query', Record<string, never>, IkmcExam[]>('ikmc:listExams'),
    saveExam: makeFunctionReference<'mutation', { exam: IkmcExam }, string>('ikmc:saveExam'),
    deleteExam: makeFunctionReference<
      'mutation',
      { examId: string },
      { deleted: boolean; deletedQuestions: number }
    >('ikmc:deleteExam'),
    listQuestions: makeFunctionReference<'query', { examId: string }, IkmcQuestion[]>(
      'ikmc:listQuestions'
    ),
    upsertQuestion: makeFunctionReference<'mutation', { question: IkmcQuestion }, string>(
      'ikmc:upsertQuestion'
    ),
    deleteQuestion: makeFunctionReference<
      'mutation',
      { questionId: string },
      { deleted: boolean }
    >('ikmc:deleteQuestion'),
    replaceExamQuestions: makeFunctionReference<
      'mutation',
      { examId: string; questions: IkmcQuestion[] },
      { count: number }
    >('ikmc:replaceExamQuestions'),
    listAttempts: makeFunctionReference<'query', { limit?: number }, IkmcAttempt[]>(
      'ikmc:listAttempts'
    ),
    recordAttempt: makeFunctionReference<'mutation', { attempt: IkmcAttempt }, string>(
      'ikmc:recordAttempt'
    ),
  },
};

export const CONVEX_URL: string = (import.meta.env.VITE_CONVEX_URL || '').trim();
export const isConvexConfigured = Boolean(CONVEX_URL);
