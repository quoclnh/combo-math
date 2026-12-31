import { useEffect, useRef } from 'react';
import { useMutation, useQuery } from 'convex/react';
import type { AppConfig, DailyHintLog, Lesson, Question, Records, SessionReport } from '../types';
import { defaultLessons, defaultQuestions } from '../data/defaultQuestions';
import { convexApi } from '../logic/convexApi';
import { getTodayKey } from '../logic/hints';

export type ConvexSyncHandlers = {
  saveLessons: (lessons: Lesson[]) => void;
  saveQuestions: (questions: Question[]) => void;
  saveConfig: (config: AppConfig) => void;
  recordSession: (report: SessionReport) => void;
  saveDailyHintLog: (log: DailyHintLog) => void;
};

/**
 * Headless component mounted only when ConvexProvider is active (VITE_CONVEX_URL set).
 * Hydrates React state from Convex real-time queries, seeds default lessons & questions if empty,
 * and registers mutation callbacks so user actions persist to Convex.
 */
export function ConvexBridge({
  onLessons,
  onQuestions,
  onConfig,
  onRecords,
  onHistory,
  onHintLog,
  onRegisterHandlers,
}: {
  onLessons: (lessons: Lesson[]) => void;
  onQuestions: (questions: Question[]) => void;
  onConfig: (config: AppConfig) => void;
  onRecords: (records: Records) => void;
  onHistory: (history: SessionReport[]) => void;
  onHintLog: (log: DailyHintLog) => void;
  onRegisterHandlers: (handlers: ConvexSyncHandlers | null) => void;
}) {
  const today = getTodayKey();
  const remoteLessons = useQuery(convexApi.lessons.list, {});
  const remoteQuestions = useQuery(convexApi.questions.list, {});
  const remoteConfig = useQuery(convexApi.config.get, {});
  const remoteRecords = useQuery(convexApi.sessions.getRecords, {});
  const remoteHistory = useQuery(convexApi.sessions.listHistory, { limit: 20 });
  const remoteHintLog = useQuery(convexApi.sessions.getDailyHintLog, { date: today });

  const seedLessons = useMutation(convexApi.lessons.seedIfEmpty);
  const replaceLessons = useMutation(convexApi.lessons.replaceAll);
  const seedQuestions = useMutation(convexApi.questions.seedIfEmpty);
  const backfillLessonIds = useMutation(convexApi.questions.backfillLessonIds);
  const replaceQuestions = useMutation(convexApi.questions.replaceAll);
  const saveConfigMutation = useMutation(convexApi.config.save);
  const recordSessionMutation = useMutation(convexApi.sessions.recordSession);
  const saveDailyHintMutation = useMutation(convexApi.sessions.saveDailyHintLog);

  const seededLessonsRef = useRef(false);
  const seededQuestionsRef = useRef(false);
  const backfilledRef = useRef(false);

  useEffect(() => {
    if (remoteLessons === undefined) return;
    if (remoteLessons.length === 0 && !seededLessonsRef.current) {
      seededLessonsRef.current = true;
      void seedLessons({ lessons: defaultLessons });
      return;
    }
    if (remoteLessons.length > 0) {
      onLessons(remoteLessons);
    }
  }, [remoteLessons, onLessons, seedLessons]);

  useEffect(() => {
    if (remoteQuestions === undefined) return;
    if (remoteQuestions.length === 0 && !seededQuestionsRef.current) {
      seededQuestionsRef.current = true;
      void seedQuestions({ questions: defaultQuestions });
      return;
    }
    if (remoteQuestions.length > 0) {
      if (!backfilledRef.current && remoteQuestions.some((q) => !q.lessonId)) {
        backfilledRef.current = true;
        const mapping = defaultQuestions
          .filter((q): q is Question & { lessonId: string } => Boolean(q.lessonId))
          .map((q) => ({ id: q.id, lessonId: q.lessonId }));
        void backfillLessonIds({ mapping });
      }
      onQuestions(remoteQuestions);
    }
  }, [remoteQuestions, onQuestions, seedQuestions, backfillLessonIds]);

  useEffect(() => {
    if (remoteConfig) onConfig(remoteConfig);
  }, [remoteConfig, onConfig]);

  useEffect(() => {
    if (remoteRecords) onRecords(remoteRecords);
  }, [remoteRecords, onRecords]);

  useEffect(() => {
    if (remoteHistory) onHistory(remoteHistory);
  }, [remoteHistory, onHistory]);

  useEffect(() => {
    if (remoteHintLog) onHintLog(remoteHintLog);
  }, [remoteHintLog, onHintLog]);

  useEffect(() => {
    onRegisterHandlers({
      saveLessons: (lessons) => {
        void replaceLessons({ lessons });
      },
      saveQuestions: (questions) => {
        void replaceQuestions({ questions });
      },
      saveConfig: (config) => {
        void saveConfigMutation({ config });
      },
      recordSession: (report) => {
        void recordSessionMutation({ report });
      },
      saveDailyHintLog: (log) => {
        void saveDailyHintMutation(log);
      },
    });
    return () => onRegisterHandlers(null);
  }, [
    onRegisterHandlers,
    replaceLessons,
    replaceQuestions,
    saveConfigMutation,
    recordSessionMutation,
    saveDailyHintMutation,
  ]);

  return null;
}
