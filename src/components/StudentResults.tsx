import { useState } from 'react';
import {
  Check,
  Flame,
  History,
  Lightbulb,
  RotateCcw,
  Target,
  Trophy,
  X,
} from 'lucide-react';
import type { SessionReport } from '../types';
import { CATEGORY_ORDER, categoryLabels, difficultyLabels } from '../data/defaultQuestions';

type StudentResultsProps = {
  report: SessionReport;
  missedCount: number;
  onRetryMissed: () => void;
  onPlayAgain: () => void;
};

export function StudentResults({
  report,
  missedCount,
  onRetryMissed,
  onPlayAgain,
}: StudentResultsProps) {
  const [showHistory, setShowHistory] = useState(false);

  const accuracyPct = report.totalQuestions
    ? Math.round((report.correctFirstAttempts / report.totalQuestions) * 100)
    : 0;

  const categoryStats = CATEGORY_ORDER.map((category) => {
    const items = report.answers.filter((a) => a.category === category);
    const firstCorrect = items.filter((a) => a.firstAttempt && a.isCorrect).length;
    const points = items.reduce((sum, a) => sum + a.points, 0);
    return {
      category,
      total: items.length,
      firstCorrect,
      accuracy: items.length ? Math.round((firstCorrect / items.length) * 100) : 0,
      points,
    };
  }).filter((item) => item.total > 0);

  return (
    <div className="play-canvas px-4 py-8 sm:px-6 md:py-10">
      <div className="mx-auto max-w-3xl space-y-6">
        {/* Hero Celebration Banner */}
        <section className="quiz-banner pop-in px-6 py-8 text-center sm:px-10">
          <div className="trophy-float mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#fff3cc] text-[#c88a19] ring-4 ring-[#f3d98b]">
            <Trophy size={34} />
          </div>
          <p className="mt-3 font-game text-sm font-extrabold text-[#7d6854]">
            Hoàn thành · {difficultyLabels[report.difficulty]}
          </p>
          <h1 className="mt-1 text-3xl font-black text-[#3b3532] sm:text-4xl">
            Xuất sắc lắm!
          </h1>
          <div className="mt-4 flex items-baseline justify-center gap-2">
            <span className="font-game text-6xl font-black text-[#5c4bc4]">
              {report.score}
            </span>
            <span className="font-game text-xl font-extrabold text-[#786d64]">điểm</span>
          </div>

          {/* 4 Key Metrics */}
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <MetricBox
              icon={<Target size={18} className="text-[#4fb455]" />}
              label="Đúng lần đầu"
              value={`${report.correctFirstAttempts}/${report.totalQuestions} (${accuracyPct}%)`}
            />
            <MetricBox
              icon={<Flame size={18} className="text-[#d96236]" />}
              label="Streak cao nhất"
              value={`${report.bestStreak}`}
            />
            <MetricBox
              icon={<Lightbulb size={18} className="text-[#3e95c7]" />}
              label="Gợi ý đã dùng"
              value={`${report.hintsUsed}`}
            />
            <MetricBox
              icon={<Trophy size={18} className="text-[#c88a19]" />}
              label="Tổng số câu"
              value={`${report.totalQuestions}`}
            />
          </div>
        </section>

        {/* Breakdown by Category */}
        <section className="cream-card p-5 sm:p-7">
          <h2 className="text-lg font-black text-[#3b3532]">Kết quả theo từng dạng bài</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {categoryStats.map((stat) => (
              <div
                key={stat.category}
                className="rounded-2xl border-2 border-[#ead8c4] bg-white p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="font-game text-base font-black text-[#3b3532]">
                    {categoryLabels[stat.category]}
                  </span>
                  <span className="font-game text-sm font-black text-[#5c4bc4]">
                    {stat.points >= 0 ? `+${stat.points}` : stat.points} điểm
                  </span>
                </div>
                <div className="mt-2.5 flex items-center gap-3">
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#f0e5d8]">
                    <div
                      className="h-full rounded-full bg-[#4fb455]"
                      style={{ width: `${stat.accuracy}%` }}
                    />
                  </div>
                  <span className="text-xs font-extrabold text-[#6c5f55]">
                    {stat.firstCorrect}/{stat.total} ({stat.accuracy}%)
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Actions */}
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            {missedCount > 0 && (
              <button
                type="button"
                onClick={onRetryMissed}
                className="btn-game flex-1 py-3.5 text-base"
              >
                <RotateCcw size={18} />
                Ôn lại {missedCount} câu sai
              </button>
            )}
            <button
              type="button"
              onClick={onPlayAgain}
              className={`${missedCount > 0 ? 'btn-cream' : 'btn-game'} flex-1 py-3.5 text-base`}
            >
              <RotateCcw size={18} />
              Luyện vòng mới
            </button>
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              className="btn-cream flex-1 py-3.5 text-base"
            >
              <History size={18} />
              {showHistory ? 'Ẩn chi tiết từng câu' : 'Xem lịch sử từng câu'}
            </button>
          </div>
          {missedCount > 0 && (
            <p className="mt-2.5 text-center text-xs font-semibold text-[#786d64]">
              Phần ôn lại câu sai không cộng thêm điểm và không dùng gợi ý.
            </p>
          )}

          {/* Question-by-question history */}
          {showHistory && (
            <div className="mt-5 divide-y divide-[#efe2d3] rounded-2xl border-2 border-[#ead8c4] bg-white px-4">
              {report.answers.map((ans, idx) => (
                <div key={`${ans.questionId}-${idx}`} className="flex items-start gap-3 py-3.5">
                  <span
                    className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white ${
                      ans.isCorrect ? 'bg-[#4fb455]' : 'bg-[#db7474]'
                    }`}
                  >
                    {ans.isCorrect ? <Check size={15} strokeWidth={3} /> : <X size={15} strokeWidth={3} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-game text-sm font-extrabold text-[#3b3532]">
                      Câu {idx + 1}: {ans.questionText}
                    </p>
                    <p className="mt-1 text-xs font-semibold text-[#786d64]">
                      Bạn trả lời:{' '}
                      <span className="text-[#3b3532]">{ans.answer || '—'}</span>
                      {!ans.firstAttempt && ' (lượt thử lại)'}
                      {ans.hintUsed && ' · có dùng gợi ý'}
                    </p>
                    <p className="mt-0.5 text-xs font-semibold text-[#2d7e3c]">
                      Đáp án đúng: {ans.correctAnswer}
                    </p>
                  </div>
                  <span
                    className={`font-game shrink-0 text-sm font-black ${
                      ans.points > 0
                        ? 'text-[#5c4bc4]'
                        : ans.points < 0
                        ? 'text-[#c9414e]'
                        : 'text-[#8c8177]'
                    }`}
                  >
                    {ans.points > 0 ? `+${ans.points}` : ans.points}đ
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function MetricBox({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl border-2 border-[#ead6bf] bg-[#fffaf0] px-3 py-3 text-center">
      <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-[#786d64]">
        {icon}
        <span>{label}</span>
      </div>
      <p className="font-game mt-1 text-lg font-black text-[#3b3532]">{value}</p>
    </div>
  );
}
