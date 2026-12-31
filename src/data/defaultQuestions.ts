import type { AppConfig, Category, Difficulty, Lesson, Question } from '../types';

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
export const defaultLessons: Lesson[] = [
  {
    id: 'bai-10',
    code: 'Bài 10',
    title: 'Khái niệm số thập phân',
    volume: 1,
    order: 10,
    description: 'Giá trị các chữ số trong số thập phân, đổi phân số thập phân.',
  },
  {
    id: 'bai-11',
    code: 'Bài 11',
    title: 'So sánh các số thập phân',
    volume: 1,
    order: 11,
    description: 'So sánh và sắp xếp các số thập phân, phân số.',
  },
  {
    id: 'bai-19',
    code: 'Bài 19',
    title: 'Phép cộng số thập phân',
    volume: 1,
    order: 19,
    description: 'Cộng hai số thập phân và tìm số hạng chưa biết.',
  },
  {
    id: 'bai-21',
    code: 'Bài 21',
    title: 'Phép nhân số thập phân',
    volume: 1,
    order: 21,
    description: 'Nhân số thập phân với số tự nhiên, 10/100/1000, và số thập phân.',
  },
  {
    id: 'bai-26',
    code: 'Bài 26',
    title: 'Hình tam giác. Diện tích hình tam giác',
    volume: 1,
    order: 26,
    description: 'Tính diện tích hình tam giác, hình chữ nhật, hình vuông.',
  },
  {
    id: 'bai-41',
    code: 'Bài 41',
    title: 'Tìm giá trị phần trăm của một số',
    volume: 2,
    order: 41,
    description: 'Tìm a% của một số và bài toán giảm giá thực tế.',
  },
  {
    id: 'bai-56',
    code: 'Bài 56',
    title: 'Các đơn vị đo thời gian, vận tốc',
    volume: 2,
    order: 56,
    description: 'Đổi đơn vị đo độ dài, khối lượng, thể tích, thời gian và tính vận tốc.',
  },
];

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
    selectedLessonIds: defaultLessons.map((l) => l.id),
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
