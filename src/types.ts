export type Category = 'multiple-choice' | 'matching' | 'missing' | 'true-false' | 'sorting';
export type Difficulty = 'easy' | 'medium' | 'hard';

export type Pair = {
  left: string;
  right: string;
};

/** A textbook lesson ("Bài") from Sách giáo khoa Toán 5 — Kết nối tri thức */
export type Lesson = {
  id: string;
  code: string; // e.g. "Bài 41"
  title: string; // e.g. "Tìm giá trị phần trăm của một số"
  volume?: number; // 1 or 2 (Tập 1 / Tập 2)
  order: number;
  description?: string;
};

export type Question = {
  id: string;
  lessonId?: string;
  text: string;
  category: Category;
  difficulty: Difficulty;
  answer: string;
  alternatives?: string[];
  options?: string[];
  pairs?: Pair[];
  image?: string;
  inLesson?: boolean;
};

export type StreakTier = {
  minStreak: number;
  multiplier: number;
};

export type ScoringConfig = {
  basePoints: number;
  difficultyMultipliers: Record<Difficulty, number>;
  streakTiers: StreakTier[];
  freeDailyHints: number;
  extraHintPenalty: number;
};

export type LessonConfig = {
  sessionTitle: string;
  questionsPerCategory: number;
  onlyLessonQuestions: boolean;
  selectedLessonIds?: string[];
};

export type AppConfig = {
  scoring: ScoringConfig;
  lesson: LessonConfig;
};

export type HintUsageType = 'none' | 'free' | 'paid';

export type DailyHintLog = {
  date: string;
  used: number;
};

export type SessionAnswer = {
  questionId: string;
  lessonId?: string;
  questionText: string;
  category: Category;
  difficulty: Difficulty;
  answer: string;
  correctAnswer: string;
  isCorrect: boolean;
  firstAttempt: boolean;
  points: number;
  hintUsed: boolean;
  hintType: HintUsageType;
};

export type SessionReport = {
  id: string;
  sessionTitle: string;
  lessonIds?: string[];
  completedAt: string;
  difficulty: Difficulty;
  score: number;
  correctFirstAttempts: number;
  totalQuestions: number;
  bestStreak: number;
  hintsUsed: number;
  answers: SessionAnswer[];
};

export type Records = {
  bestScore: number;
  longestStreak: number;
  totalQuestions: number;
  totalFirstAttemptCorrect: number;
  firstAttemptAccuracy: number;
  totalHints: number;
};

// ===== IKMC (Kangaroo Benjamin — Grade 5–6) =====

export type IkmcChoice = 'A' | 'B' | 'C' | 'D' | 'E';
export type IkmcPointTier = 3 | 4 | 5;
export type IkmcLanguageMode = 'both' | 'vi' | 'en';

export type IkmcExam = {
  id: string;
  title: string;
  year?: number;
  durationMinutes: number; // default 75
  description?: string;
  active?: boolean;
};

export type IkmcQuestion = {
  id: string;
  examId: string;
  number: number; // 1..30
  points: IkmcPointTier; // 1–10: 3, 11–20: 4, 21–30: 5
  textVi: string;
  textEn?: string;
  image?: string;
  options: [string, string, string, string, string]; // A, B, C, D, E
  answer: IkmcChoice;
};

export type IkmcAnswerEntry = {
  questionId: string;
  number: number;
  points: IkmcPointTier;
  selected: IkmcChoice | null;
  correct: IkmcChoice;
  status: 'correct' | 'wrong' | 'blank';
  delta: number; // +points, -points/4, or 0
};

export type IkmcAttempt = {
  id: string;
  examId: string;
  examTitle: string;
  completedAt: string;
  durationSecondsUsed: number;
  baseScore: number; // 30
  earnedPoints: number;
  penaltyPoints: number;
  finalScore: number; // clamped 0..150 (usually 30 + earned - penalty)
  maxScore: number; // 150
  correctCount: number;
  wrongCount: number;
  blankCount: number;
  totalQuestions: number;
  answers: IkmcAnswerEntry[];
};
