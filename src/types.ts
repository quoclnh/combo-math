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
