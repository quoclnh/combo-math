import type { AppConfig, Category, Difficulty, Lesson, Question, Records } from '../types';

export const initialRecords: Records = {
  bestScore: 0,
  longestStreak: 0,
  totalQuestions: 0,
  totalFirstAttemptCorrect: 0,
  firstAttemptAccuracy: 0,
  totalHints: 0,
};

export const CATEGORY_ORDER: Category[] = [
  'multiple-choice',
  'true-false',
  'missing',
  'matching',
  'sorting',
];

export const categoryLabels: Record<Category, string> = {
  'multiple-choice': 'Trắc nghiệm',
  'true-false': 'Đúng hay sai',
  missing: 'Điền số / chữ',
  matching: 'Nối cặp',
  sorting: 'Sắp xếp số',
};

export const difficultyLabels: Record<Difficulty, string> = {
  easy: 'Dễ',
  medium: 'Vừa',
  hard: 'Khó',
};

/**
 * Sample lessons aligned with Sách giáo khoa Toán 5 — Kết nối tri thức với cuộc sống.
 * Teachers can freely add, edit, or delete lessons in /admin.
 */
export const defaultLessons: Lesson[] = [];

export const formatLessonLabel = (lesson: Pick<Lesson, 'code' | 'title'>): string =>
  `${lesson.code}: ${lesson.title}`;

export const defaultConfig: AppConfig = {
  scoring: {
    basePoints: 10,
    difficultyMultipliers: {
      easy: 1,
      medium: 1.5,
      hard: 2,
    },
    streakTiers: [
      { minStreak: 0, multiplier: 1 },
      { minStreak: 2, multiplier: 1.2 },
      { minStreak: 4, multiplier: 1.4 },
      { minStreak: 6, multiplier: 1.6 },
      { minStreak: 8, multiplier: 1.8 },
      { minStreak: 10, multiplier: 2 },
    ],
    freeDailyHints: 2,
    extraHintPenalty: 10,
  },
  lesson: {
    sessionTitle: 'Thử thách Toán lớp 5',
    questionsPerCategory: 2,
    onlyLessonQuestions: false,
    selectedLessonIds: [],
  },
};

export const defaultQuestions: Question[] = [];

export const emptyLesson: Lesson = {
  id: '',
  code: '',
  title: '',
  volume: 2,
  order: 1,
  description: '',
};

export const emptyQuestion: Question = {
  id: '',
  lessonId: '',
  text: '',
  category: 'multiple-choice',
  difficulty: 'easy',
  answer: '',
  options: ['', '', '', ''],
  alternatives: [],
  pairs: [
    { left: '', right: '' },
    { left: '', right: '' },
  ],
  image: '',
  inLesson: true,
};
