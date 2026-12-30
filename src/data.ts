export type Category = 'multiple-choice' | 'matching' | 'missing' | 'true-false' | 'sorting';
export type Difficulty = 'easy' | 'medium' | 'hard';

export type Pair = { left: string; right: string };

export type Question = {
  id: string;
  text: string;
  category: Category;
  difficulty: Difficulty;
  answer: string;
  alternatives?: string[];
  options?: string[];
  pairs?: Pair[];
  image?: string;
};

export type SessionAnswer = {
  questionId: string;
  questionText: string;
  category: Category;
  difficulty: Difficulty;
  answer: string;
  correctAnswer: string;
  isCorrect: boolean;
  firstAttempt: boolean;
  points: number;
  hintUsed: boolean;
};

export type SessionReport = {
  id: string;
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
  firstAttemptAccuracy: number;
  totalHints: number;
};

export const categoryLabels: Record<Category, string> = {
  'multiple-choice': 'Trắc nghiệm',
  matching: 'Nối cặp',
  missing: 'Điền số',
  'true-false': 'Đúng hay sai',
  sorting: 'Sắp xếp số',
};

export const categoryDescriptions: Record<Category, string> = {
  'multiple-choice': 'Chọn một đáp án đúng',
  matching: 'Nối các cặp tương ứng',
  missing: 'Điền đáp án vào ô trống',
  'true-false': 'Chọn đúng hoặc sai',
  sorting: 'Xếp các thẻ theo thứ tự',
};

export const difficultyLabels: Record<Difficulty, string> = {
  easy: 'Dễ',
  medium: 'Vừa',
  hard: 'Khó',
};

export const defaultQuestions: Question[] = [
  { id: 'q-1', text: 'Kết quả của 3,5 + 2,75 là bao nhiêu?', category: 'multiple-choice', difficulty: 'easy', answer: '6.25', options: ['5,25', '6,25', '6,15', '5,75'] },
  { id: 'q-2', text: 'Số nào lớn hơn: 7,08 hay 7,8?', category: 'true-false', difficulty: 'easy', answer: '7,8 lớn hơn 7,08', options: ['Đúng', 'Sai'] },
  { id: 'q-3', text: 'Điền số còn thiếu: 4 × ___ = 36', category: 'missing', difficulty: 'easy', answer: '9', alternatives: ['09'] },
  { id: 'q-4', text: 'Nối mỗi phân số với số thập phân tương ứng.', category: 'matching', difficulty: 'medium', answer: '1/2=0,5|1/4=0,25|3/4=0,75', pairs: [{ left: '1/2', right: '0,5' }, { left: '1/4', right: '0,25' }, { left: '3/4', right: '0,75' }] },
  { id: 'q-5', text: 'Sắp xếp các số theo thứ tự từ bé đến lớn.', category: 'sorting', difficulty: 'medium', answer: '1.25|1.5|1.75|2', alternatives: ['1,25|1,5|1,75|2'], options: ['1,5', '2', '1,25', '1,75'] },
  { id: 'q-6', text: 'Một cửa hàng giảm 20% cho chiếc cặp giá 250.000đ. Giá sau giảm là bao nhiêu?', category: 'multiple-choice', difficulty: 'medium', answer: '200000', alternatives: ['200.000', '200000đ'], options: ['200.000đ', '210.000đ', '225.000đ', '205.000đ'] },
  { id: 'q-7', text: 'Một hình chữ nhật có chiều dài 12 cm và chiều rộng 7 cm. Diện tích là ___ cm².', category: 'missing', difficulty: 'hard', answer: '84' },
  { id: 'q-8', text: 'Phân số 6/8 bằng phân số 3/4.', category: 'true-false', difficulty: 'hard', answer: 'Đúng', options: ['Đúng', 'Sai'] },
  { id: 'q-9', text: 'Nối đại lượng với cách đổi phù hợp.', category: 'matching', difficulty: 'hard', answer: '2m=200cm|3kg=3000g|1,5l=1500ml', pairs: [{ left: '2 m', right: '200 cm' }, { left: '3 kg', right: '3000 g' }, { left: '1,5 l', right: '1500 ml' }] },
  { id: 'q-10', text: 'Sắp xếp các phân số theo thứ tự từ lớn đến bé.', category: 'sorting', difficulty: 'hard', answer: '3/4|2/3|1/2', alternatives: ['3/4|2/3|1/2'], options: ['2/3', '1/2', '3/4'] },
];

export const emptyQuestion: Question = {
  id: '', text: '', category: 'multiple-choice', difficulty: 'easy', answer: '', options: ['', '', '', ''], alternatives: [], pairs: [],
};
