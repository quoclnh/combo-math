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

export const categoryDescriptions: Record<Category, string> = {
  'multiple-choice': 'Chọn 1 đáp án đúng',
  'true-false': 'Chọn Đúng hoặc Sai',
  missing: 'Gõ số hoặc từ còn thiếu',
  matching: 'Chạm từng cặp tương ứng',
  sorting: 'Chạm thẻ theo đúng thứ tự',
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

export const defaultQuestions: Question[] = [
  // Multiple-choice
  {
    id: 'mc-e1',
    lessonId: 'bai-19',
    text: 'Kết quả của 3,5 + 2,75 là bao nhiêu?',
    category: 'multiple-choice',
    difficulty: 'easy',
    answer: '6,25',
    alternatives: ['6.25'],
    options: ['5,25', '6,25', '6,15', '5,75'],
    inLesson: true,
  },
  {
    id: 'mc-e2',
    lessonId: 'bai-10',
    text: 'Chữ số 7 trong số thập phân 14,72 có giá trị là bao nhiêu?',
    category: 'multiple-choice',
    difficulty: 'easy',
    answer: '7/10',
    alternatives: ['0,7', '0.7'],
    options: ['7', '7/10', '7/100', '70'],
    inLesson: true,
  },
  {
    id: 'mc-m1',
    lessonId: 'bai-41',
    text: 'Một chiếc cặp giá 250.000đ được giảm 20%. Giá sau khi giảm là bao nhiêu?',
    category: 'multiple-choice',
    difficulty: 'medium',
    answer: '200.000đ',
    alternatives: ['200000', '200.000', '200000đ'],
    options: ['200.000đ', '210.000đ', '225.000đ', '205.000đ'],
    inLesson: true,
  },
  {
    id: 'mc-m2',
    lessonId: 'bai-21',
    text: 'Kết quả của phép tính 4,5 × 1,2 là bao nhiêu?',
    category: 'multiple-choice',
    difficulty: 'medium',
    answer: '5,4',
    alternatives: ['5.4', '5,40'],
    options: ['5,4', '5,04', '4,54', '6,4'],
    inLesson: true,
  },
  {
    id: 'mc-h1',
    lessonId: 'bai-26',
    text: 'Một hình tam giác có đáy 12 cm và chiều cao 7,5 cm. Diện tích hình tam giác là:',
    category: 'multiple-choice',
    difficulty: 'hard',
    answer: '45 cm²',
    alternatives: ['45'],
    options: ['90 cm²', '45 cm²', '42,5 cm²', '39 cm²'],
    inLesson: true,
  },
  {
    id: 'mc-h2',
    lessonId: 'bai-41',
    text: '25% của 160 bằng bao nhiêu?',
    category: 'multiple-choice',
    difficulty: 'hard',
    answer: '40',
    options: ['32', '40', '45', '50'],
    inLesson: true,
  },

  // True or False
  {
    id: 'tf-e1',
    lessonId: 'bai-11',
    text: 'Số thập phân 7,8 lớn hơn số thập phân 7,08.',
    category: 'true-false',
    difficulty: 'easy',
    answer: 'Đúng',
    options: ['Đúng', 'Sai'],
    inLesson: true,
  },
  {
    id: 'tf-e2',
    lessonId: 'bai-56',
    text: '1 giờ 30 phút bằng 1,3 giờ.',
    category: 'true-false',
    difficulty: 'easy',
    answer: 'Sai',
    options: ['Đúng', 'Sai'],
    inLesson: true,
  },
  {
    id: 'tf-m1',
    lessonId: 'bai-21',
    text: 'Khi nhân một số thập phân với 100, ta dịch dấu phẩy sang phải hai chữ số.',
    category: 'true-false',
    difficulty: 'medium',
    answer: 'Đúng',
    options: ['Đúng', 'Sai'],
    inLesson: true,
  },
  {
    id: 'tf-m2',
    lessonId: 'bai-10',
    text: 'Phân số 3/5 viết dưới dạng số thập phân là 0,35.',
    category: 'true-false',
    difficulty: 'medium',
    answer: 'Sai',
    options: ['Đúng', 'Sai'],
    inLesson: true,
  },
  {
    id: 'tf-h1',
    lessonId: 'bai-41',
    text: 'Phân số 6/8 bằng phân số 3/4 và đều bằng 75%.',
    category: 'true-false',
    difficulty: 'hard',
    answer: 'Đúng',
    options: ['Đúng', 'Sai'],
    inLesson: true,
  },
  {
    id: 'tf-h2',
    lessonId: 'bai-26',
    text: 'Nếu cạnh hình vuông tăng gấp đôi thì diện tích tăng gấp đôi.',
    category: 'true-false',
    difficulty: 'hard',
    answer: 'Sai',
    options: ['Đúng', 'Sai'],
    inLesson: true,
  },

  // Missing number / text
  {
    id: 'ms-e1',
    lessonId: 'bai-21',
    text: 'Điền số còn thiếu: 4 × ___ = 36',
    category: 'missing',
    difficulty: 'easy',
    answer: '9',
    alternatives: ['09'],
    inLesson: true,
  },
  {
    id: 'ms-e2',
    lessonId: 'bai-19',
    text: 'Điền số thập phân thích hợp: 2,5 + ___ = 6',
    category: 'missing',
    difficulty: 'easy',
    answer: '3,5',
    alternatives: ['3.5'],
    inLesson: true,
  },
  {
    id: 'ms-m1',
    lessonId: 'bai-21',
    text: 'Tìm x biết: x × 4 = 18',
    category: 'missing',
    difficulty: 'medium',
    answer: '4,5',
    alternatives: ['4.5'],
    inLesson: true,
  },
  {
    id: 'ms-m2',
    lessonId: 'bai-56',
    text: 'Điền số thích hợp: 3 km 450 m = ___ km',
    category: 'missing',
    difficulty: 'medium',
    answer: '3,45',
    alternatives: ['3.45', '3,450'],
    inLesson: true,
  },
  {
    id: 'ms-h1',
    lessonId: 'bai-26',
    text: 'Một hình chữ nhật dài 12 cm, rộng 7 cm. Diện tích là ___ cm².',
    category: 'missing',
    difficulty: 'hard',
    answer: '84',
    inLesson: true,
  },
  {
    id: 'ms-h2',
    lessonId: 'bai-56',
    text: 'Một ô tô đi quãng đường 135 km trong 2,5 giờ. Vận tốc là ___ km/giờ.',
    category: 'missing',
    difficulty: 'hard',
    answer: '54',
    inLesson: true,
  },

  // Matching
  {
    id: 'mt-e1',
    lessonId: 'bai-19',
    text: 'Nối phép tính với kết quả đúng.',
    category: 'matching',
    difficulty: 'easy',
    answer: '12 + 8=20|25 - 9=16|6 × 7=42',
    pairs: [
      { left: '12 + 8', right: '20' },
      { left: '25 - 9', right: '16' },
      { left: '6 × 7', right: '42' },
    ],
    inLesson: true,
  },
  {
    id: 'mt-m1',
    lessonId: 'bai-10',
    text: 'Nối mỗi phân số với số thập phân tương ứng.',
    category: 'matching',
    difficulty: 'medium',
    answer: '1/2=0,5|1/4=0,25|3/4=0,75',
    pairs: [
      { left: '1/2', right: '0,5' },
      { left: '1/4', right: '0,25' },
      { left: '3/4', right: '0,75' },
    ],
    inLesson: true,
  },
  {
    id: 'mt-h1',
    lessonId: 'bai-56',
    text: 'Nối đại lượng với cách đổi phù hợp.',
    category: 'matching',
    difficulty: 'hard',
    answer: '2 m=200 cm|3 kg=3000 g|1,5 l=1500 ml',
    pairs: [
      { left: '2 m', right: '200 cm' },
      { left: '3 kg', right: '3000 g' },
      { left: '1,5 l', right: '1500 ml' },
    ],
    inLesson: true,
  },

  // Sorting
  {
    id: 'st-e1',
    lessonId: 'bai-11',
    text: 'Sắp xếp các số theo thứ tự từ bé đến lớn.',
    category: 'sorting',
    difficulty: 'easy',
    answer: '4,2|4,5|4,8|5,1',
    options: ['4,8', '4,2', '5,1', '4,5'],
    inLesson: true,
  },
  {
    id: 'st-m1',
    lessonId: 'bai-11',
    text: 'Sắp xếp các số thập phân theo thứ tự từ bé đến lớn.',
    category: 'sorting',
    difficulty: 'medium',
    answer: '1,25|1,5|1,75|2',
    options: ['1,5', '2', '1,25', '1,75'],
    inLesson: true,
  },
  {
    id: 'st-h1',
    lessonId: 'bai-11',
    text: 'Sắp xếp các phân số theo thứ tự từ lớn đến bé.',
    category: 'sorting',
    difficulty: 'hard',
    answer: '3/4|2/3|1/2',
    options: ['2/3', '1/2', '3/4'],
    inLesson: true,
  },
];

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
  lessonId: 'bai-41',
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
