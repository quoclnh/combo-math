import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Flame,
  Lightbulb,
  Play,
  Target,
  Trophy,
} from 'lucide-react';
import type { AppConfig, Category, Difficulty, Lesson, Question, Records, SessionReport } from '../types';
import {
  categoryDescriptions,
  categoryLabels,
  difficultyLabels,
  formatLessonLabel,
} from '../data/defaultQuestions';
import { filterQuestionsForSession, getActiveLessons } from '../logic/lessonFilter';

type StudentSetupProps = {
  config: AppConfig;
  lessons: Lesson[];
  difficulty: Difficulty;
  setDifficulty: (value: Difficulty) => void;
  orderedCategories: Category[];
  moveCategory: (index: number, direction: -1 | 1) => void;
  questionsPerCategory: number;
  setQuestionsPerCategory: (value: number) => void;
  questions: Question[];
  records: Records;
  history: SessionReport[];
  freeHintsRemaining: number;
  onStart: () => void;
};

const difficultyTone: Record<Difficulty, { border: string; activeBg: string; dot: string }> = {
  easy: { border: 'border-[#6ac46e]', activeBg: 'bg-[#eefbf0]', dot: 'bg-[#4fb455]' },
  medium: { border: 'border-[#d7b54b]', activeBg: 'bg-[#fff9e3]', dot: 'bg-[#d99d26]' },
  hard: { border: 'border-[#db7474]', activeBg: 'bg-[#fff0f0]', dot: 'bg-[#d45757]' },
};

export function StudentSetup({
  config,
  lessons,
  difficulty,
  setDifficulty,
  orderedCategories,
  moveCategory,
  questionsPerCategory,
  setQuestionsPerCategory,
  questions,
  records,
  history,
  freeHintsRemaining,
  onStart,
}: StudentSetupProps) {
  const [showRules, setShowRules] = useState(false);

  const activeLessons = getActiveLessons(config, lessons);
  const pool = filterQuestionsForSession(questions, config, lessons);

  const getCategoryCount = (cat: Category) => {
    const exact = pool.filter((q) => q.category === cat && q.difficulty === difficulty).length;
    if (exact > 0) return Math.min(questionsPerCategory, exact);
    const anyDiff = pool.filter((q) => q.category === cat).length;
    return Math.min(questionsPerCategory, anyDiff);
  };

  const totalPlanned = orderedCategories.reduce((sum, cat) => sum + getCategoryCount(cat), 0);

  return (
    <div className="play-canvas px-4 py-7 sm:px-6 md:py-10">
      <div className="mx-auto max-w-3xl space-y-6">
        {/* Focused Title Banner */}
        <header className="quiz-banner px-6 py-6 text-center sm:px-10">
          <p className="font-game text-sm font-extrabold tracking-wide text-[#8c6443]">
            Math Quest · The Streak Challenge
          </p>
          <h1 className="mt-1 text-3xl font-black tracking-tight text-[#3b3532] sm:text-4xl">
            {config.lesson.sessionTitle}
          </h1>

          {/* Active textbook lesson(s) badge */}
          {activeLessons.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              {activeLessons.map((lesson) => (
                <span
                  key={lesson.id}
                  className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#dfc3a4] bg-[#fffaf0] px-3 py-1 text-xs font-extrabold text-[#6b4f35]"
                >
                  <BookOpen size={13} className="text-[#5c4bc4]" />
                  {formatLessonLabel(lesson)}
                </span>
              ))}
            </div>
          )}

          {/* Compact Personal Records Strip */}
          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            <RecordPill icon={<Trophy size={16} className="text-[#c88a19]" />} label="Điểm cao nhất" value={`${records.bestScore}`} />
            <RecordPill icon={<Flame size={16} className="text-[#d96236]" />} label="Streak dài nhất" value={`${records.longestStreak}`} />
            <RecordPill icon={<Target size={16} className="text-[#4a9b60]" />} label="Đúng lần đầu" value={`${records.firstAttemptAccuracy}%`} />
            <RecordPill label="Đã hoàn thành" value={`${records.totalQuestions} câu`} />
            <RecordPill icon={<Lightbulb size={16} className="text-[#3e95c7]" />} label="Gợi ý đã dùng" value={`${records.totalHints}`} />
          </div>
        </header>

        {/* Main Setup Card */}
        <section className="cream-card space-y-7 p-5 sm:p-8">
          {/* 1. Difficulty */}
          <div>
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-lg font-black text-[#3b3532]">Chọn độ khó</h2>
              <span className="text-xs font-bold text-[#786d64]">
                Điểm gốc: {config.scoring.basePoints}đ
              </span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {(['easy', 'medium', 'hard'] as Difficulty[]).map((level) => {
                const selected = difficulty === level;
                const tone = difficultyTone[level];
                const mult = config.scoring.difficultyMultipliers[level];
                const baseEarned = Math.round(config.scoring.basePoints * mult);
                return (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setDifficulty(level)}
                    className={`rounded-2xl border-[3px] px-4 py-3.5 text-left transition ${
                      selected
                        ? `${tone.border} ${tone.activeBg} shadow-[0_4px_0_rgba(0,0,0,0.1)]`
                        : 'border-[#e6d2bc] bg-white hover:border-[#c9aa89]'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className={`h-3 w-3 rounded-full ${tone.dot}`} />
                      <span className="font-game text-base font-black text-[#3b3532]">
                        {difficultyLabels[level]}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-bold text-[#786d64]">
                      ×{mult} · {baseEarned} điểm/câu
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Exercise Order & Count */}
          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-[#3b3532]">Thứ tự dạng bài</h2>
                <p className="text-xs font-semibold text-[#786d64]">
                  Dùng mũi tên lên/xuống để sắp xếp thứ tự bạn muốn làm.
                </p>
              </div>
              <label className="flex items-center gap-2 text-xs font-bold text-[#5a5048]">
                <span>Số câu / dạng:</span>
                <select
                  value={questionsPerCategory}
                  onChange={(e) => setQuestionsPerCategory(Number(e.target.value))}
                  className="rounded-xl border-2 border-[#dfc7ad] bg-white px-3 py-1.5 font-game text-sm font-extrabold text-[#3b3532] outline-none focus:border-[#5c4bc4]"
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n} câu
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="space-y-2">
              {orderedCategories.map((category, index) => {
                const count = getCategoryCount(category);
                return (
                  <div
                    key={category}
                    className="flex items-center gap-3 rounded-2xl border-2 border-[#ead8c4] bg-white px-3.5 py-2.5"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#f5e7d5] font-game text-sm font-black text-[#7d5a3b]">
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-game text-sm font-extrabold text-[#3b3532]">
                        {categoryLabels[category]}
                      </p>
                      <p className="truncate text-xs text-[#786d64]">
                        {categoryDescriptions[category]}
                      </p>
                    </div>
                    <span className="rounded-full bg-[#f7efe6] px-2.5 py-1 text-xs font-extrabold text-[#6c5f55]">
                      {count} câu
                    </span>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        aria-label={`Đưa ${categoryLabels[category]} lên`}
                        onClick={() => moveCategory(index, -1)}
                        disabled={index === 0}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#e3d0bc] bg-[#fffdf8] text-[#5e5249] hover:bg-[#f6eadc] disabled:opacity-30"
                      >
                        <ArrowUp size={15} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Đưa ${categoryLabels[category]} xuống`}
                        onClick={() => moveCategory(index, 1)}
                        disabled={index === orderedCategories.length - 1}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#e3d0bc] bg-[#fffdf8] text-[#5e5249] hover:bg-[#f6eadc] disabled:opacity-30"
                      >
                        <ArrowDown size={15} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3. Concise Collapsible Rules */}
          <div className="rounded-2xl border-2 border-[#ead8c4] bg-[#fffaf1]">
            <button
              type="button"
              onClick={() => setShowRules((v) => !v)}
              className="flex w-full items-center justify-between px-4 py-3 text-left"
            >
              <span className="font-game text-sm font-extrabold text-[#4f433b]">
                Luật tính điểm & gợi ý ({freeHintsRemaining}/{config.scoring.freeDailyHints} gợi ý miễn phí hôm nay)
              </span>
              {showRules ? <ChevronUp size={18} className="text-[#786d64]" /> : <ChevronDown size={18} className="text-[#786d64]" />}
            </button>
            {showRules && (
              <div className="space-y-2 border-t border-[#ead8c4] px-4 py-3 text-xs leading-relaxed text-[#5f544c]">
                <p>
                  <strong>Điểm câu đúng:</strong> {config.scoring.basePoints} × hệ số độ khó × hệ số streak (làm tròn).
                </p>
                <p>
                  <strong>Hệ số Streak:</strong>{' '}
                  {config.scoring.streakTiers
                    .map((tier) => `${tier.minStreak}+ câu (×${tier.multiplier})`)
                    .join(' · ')}
                </p>
                <p>
                  <strong>Trả lời sai:</strong> Streak về 0, không bị trừ điểm đã có. Bạn được thử lại 1 lần (không cộng lại điểm/streak).
                </p>
                <p>
                  <strong>Gợi ý:</strong> {config.scoring.freeDailyHints} gợi ý đầu mỗi ngày miễn phí và vẫn tính điểm bình thường (không tăng streak). Từ gợi ý thứ {config.scoring.freeDailyHints + 1}, câu đó không tính điểm và trừ {config.scoring.extraHintPenalty} điểm.
                </p>
              </div>
            )}
          </div>

          {/* Start CTA */}
          <button
            type="button"
            onClick={onStart}
            disabled={totalPlanned === 0}
            className="btn-game w-full py-4 text-lg"
          >
            <Play size={20} fill="currentColor" />
            Bắt đầu làm bài ({totalPlanned} câu)
          </button>
        </section>

        {/* Recent sessions (compact, only when present) */}
        {history.length > 0 && (
          <section className="cream-card px-5 py-4 sm:px-6">
            <h3 className="text-sm font-black text-[#4d423a]">Buổi luyện tập gần đây</h3>
            <div className="mt-2.5 divide-y divide-[#efe2d3]">
              {history.slice(0, 3).map((item) => (
                <div key={item.id} className="flex items-center justify-between py-2 text-sm">
                  <span className="font-semibold text-[#5b5048]">
                    {difficultyLabels[item.difficulty]} · {item.correctFirstAttempts}/{item.totalQuestions} đúng lần đầu
                  </span>
                  <span className="font-game font-black text-[#5c4bc4]">{item.score} điểm</span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function RecordPill({
  icon,
  label,
  value,
}: {
  icon?: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-[#ead6bf] bg-[#fffaf0] px-2.5 py-2 text-center">
      <div className="flex items-center justify-center gap-1 text-[11px] font-bold text-[#7f7165]">
        {icon}
        <span className="truncate">{label}</span>
      </div>
      <p className="font-game mt-0.5 text-lg font-black text-[#3b3532]">{value}</p>
    </div>
  );
}
