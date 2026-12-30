import { useEffect, useRef } from 'react';
import { useMutation, useQuery } from 'convex/react';
import type { AppConfig, DailyHintLog, Question, Records, SessionReport } from '../types';
import { defaultQuestions } from '../data/defaultQuestions';
import { convexApi } from '../logic/convexApi';
import { getTodayKey } from '../logic/hints';

export type ConvexSyncHandlers = {
  saveQuestions: (questions: Question[]) => void;
  saveConfig: (config: AppConfig) => void;
  recordSession: (report: SessionReport) => void;
  saveDailyHintLog: (log: DailyHintLog) => void;
};

/**
 * Headless component mounted only when ConvexProvider is active (VITE_CONVEX_URL set).
 * Hydrates React state from Convex real-time queries, seeds default questions if the DB is empty,
 * and registers mutation callbacks so user actions persist to Convex.
 */
export function ConvexBridge({
  onQuestions,
  onConfig,
  onRecords,
  onHistory,
  onHintLog,
  onRegisterHandlers,
}: {
  onQuestions: (questions: Question[]) => void;
  onConfig: (config: AppConfig) => void;
  onRecords: (records: Records) => void;
  onHistory: (history: SessionReport[]) => void;
  onHintLog: (log: DailyHintLog) => void;
  onRegisterHandlers: (handlers: ConvexSyncHandlers | null) => void;
}) {
  const today = getTodayKey();
  const remoteQuestions = useQuery(convexApi.questions.list, {});
  const remoteConfig = useQuery(convexApi.config.get, {});
  const remoteRecords = useQuery(convexApi.sessions.getRecords, {});
  const remoteHistory = useQuery(convexApi.sessions.listHistory, { limit: 20 });
  const remoteHintLog = useQuery(convexApi.sessions.getDailyHintLog, { date: today });

  const seedQuestions = useMutation(convexApi.questions.seedIfEmpty);
  const replaceQuestions = useMutation(convexApi.questions.replaceAll);
  const saveConfigMutation = useMutation(convexApi.config.save);
  const recordSessionMutation = useMutation(convexApi.sessions.recordSession);
  const saveDailyHintMutation = useMutation(convexApi.sessions.saveDailyHintLog);

  const seededRef = useRef(false);

  useEffect(() => {
    if (remoteQuestions === undefined) return;
    if (remoteQuestions.length === 0 && !seededRef.current) {
      seededRef.current = true;
      void seedQuestions({ questions: defaultQuestions });
      return;
    }
    if (remoteQuestions.length > 0) {
      onQuestions(remoteQuestions);
    }
  }, [remoteQuestions, onQuestions, seedQuestions]);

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
    replaceQuestions,
    saveConfigMutation,
    recordSessionMutation,
    saveDailyHintMutation,
  ]);

  return null;
}
