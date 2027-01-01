import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  Clock,
  Eraser,
  History,
  Languages,
  Minus,
  Play,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import type {
  IkmcAttempt,
  IkmcChoice,
  IkmcExam,
  IkmcLanguageMode,
  IkmcPointTier,
} from '../types';
import { convexApi } from '../logic/convexApi';
import {
  IKMC_BASE_SCORE,
  IKMC_CHOICES,
  IKMC_MAX_SCORE,
  formatIkmcScore,
  getIkmcPenalty,
  gradeIkmcExam,
} from '../logic/ikmcScoring';

type View = 'home' | 'exam' | 'results';

const CHOICE_TILES = [
  'choice-sky',
  'choice-coral',
  'choice-green',
  'choice-gold',
  'border-[#8f7ce0] shadow-[inset_0_0_0_2px_#6d5ac0,0_6px_0_#6d5ac0]',
];

function formatTimer(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function IkmcStudent() {
  const exams = useQuery(convexApi.ikmc.listExams, {}) ?? [];
  const attempts = useQuery(convexApi.ikmc.listAttempts, { limit: 15 }) ?? [];
  const recordAttempt = useMutation(convexApi.ikmc.recordAttempt);

  const [selectedExamId, setSelectedExamId] = useState<string>('');
  const activeExamId = selectedExamId || exams.find((e) => e.active !== false)?.id || exams[0]?.id || '';
  const activeExam = exams.find((e) => e.id === activeExamId) ?? null;

  const questions = useQuery(
    convexApi.ikmc.listQuestions,
    activeExamId ? { examId: activeExamId } : 'skip'
  );

  const [view, setView] = useState<View>('home');
  const [lang, setLang] = useState<IkmcLanguageMode>('both');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selections, setSelections] = useState<Record<string, IkmcChoice | undefined>>({});
  const [secondsLeft, setSecondsLeft] = useState(75 * 60);
  const [attempt, setAttempt] = useState<IkmcAttempt | null>(null);
  const [showReview, setShowReview] = useState(false);

  const startedAtRef = useRef<number>(0);
  const autoSubmittedRef = useRef(false);

  const sortedQuestions = useMemo(
    () => [...(questions ?? [])].sort((a, b) => a.number - b.number),
    [questions]
  );

  const finishExam = () => {
    if (!activeExam || sortedQuestions.length === 0) return;
    const elapsed = Math.min(
      activeExam.durationMinutes * 60,
      Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000))
    );
    const graded = gradeIkmcExam({
      examId: activeExam.id,
      examTitle: activeExam.title,
      questions: sortedQuestions,
      selections,
      durationSecondsUsed: elapsed,
    });
    setAttempt(graded);
    setView('results');
    void recordAttempt({ attempt: graded });
  };

  useEffect(() => {
    if (view !== 'exam') return;
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          if (!autoSubmittedRef.current) {
            autoSubmittedRef.current = true;
            window.setTimeout(() => finishExam(), 0);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, activeExam?.id, sortedQuestions.length, selections]);

  const startExam = (exam: IkmcExam) => {
    setSelectedExamId(exam.id);
    setSelections({});
    setCurrentIndex(0);
    setSecondsLeft(exam.durationMinutes * 60);
    startedAtRef.current = Date.now();
    autoSubmittedRef.current = false;
    setShowReview(false);
    setView('exam');
  };

  if (view === 'exam' && activeExam && sortedQuestions.length > 0) {
    const q = sortedQuestions[currentIndex];
    const selected = selections[q.id];
    const answeredCount = sortedQuestions.filter((item) => Boolean(selections[item.id])).length;
    const blankCount = sortedQuestions.length - answeredCount;
    const penalty = getIkmcPenalty(q.points);
    const isLowTime = secondsLeft <= 300;

    return (
      <div className="play-canvas flex min-h-screen flex-col px-4 py-5 sm:px-6">
        <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-5">
          {/* Top Exam HUD */}
          <header className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                if (window.confirm('Thoát khỏi bài thi? Kết quả hiện tại sẽ không được lưu.')) {
                  setView('home');
                }
              }}
              className="btn-cream px-3.5 py-2 text-sm"
            >
              <ArrowLeft size={16} />
              Thoát
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-game text-sm font-black shadow-sm ring-2 ${
                  isLowTime
                    ? 'bg-[#fff0f2] text-[#b42334] ring-[#e36b78]'
                    : 'bg-[#fffdf4] text-[#3b3532] ring-[#e2c6a6]'
                }`}
              >
                <Clock size={16} />
                {formatTimer(secondsLeft)}
              </span>
              <span className="rounded-full bg-[#fffdf4] px-3 py-1.5 text-xs font-extrabold text-[#5c4bc4] ring-1 ring-[#e2c6a6]">
                Đã làm: {answeredCount}/{sortedQuestions.length}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setLang((prev) => (prev === 'both' ? 'vi' : prev === 'vi' ? 'en' : 'both'))
                }
                className="btn-cream px-3 py-2 text-xs"
                title="Đổi ngôn ngữ hiển thị"
              >
                <Languages size={15} />
                {lang === 'both' ? 'Song ngữ' : lang === 'vi' ? 'Tiếng Việt' : 'English'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const ok = window.confirm(
                    blankCount > 0
                      ? `Nộp bài ngay? Bạn đã làm ${answeredCount} câu và bỏ trống ${blankCount} câu (không bị trừ điểm).`
                      : 'Bạn đã làm đủ tất cả câu hỏi. Nộp bài ngay?'
                  );
                  if (ok) finishExam();
                }}
                className="btn-game px-4 py-2 text-sm"
              >
                <Send size={15} />
                Nộp bài
              </button>
            </div>
          </header>

          {/* Question Card */}
          <section key={q.id} className="quiz-banner question-in px-6 py-6 sm:px-9 sm:py-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-game text-sm font-black text-[#7d6854]">
                Câu {q.number} / {sortedQuestions.length}
              </span>
              <span className="rounded-full bg-[#f3f0ff] px-3 py-1 font-game text-xs font-black text-[#5c4bc4]">
                +{q.points} điểm · sai −{formatIkmcScore(penalty)} · bỏ trống 0
              </span>
            </div>

            {(lang === 'both' || lang === 'vi') && (
              <h1 className="mt-3 text-xl font-black leading-snug text-[#3b3532] sm:text-2xl">
                {q.textVi}
              </h1>
            )}
            {(lang === 'both' || lang === 'en') && q.textEn && (
              <p
                className={`mt-2 leading-relaxed ${
                  lang === 'en'
                    ? 'text-xl font-black text-[#3b3532] sm:text-2xl'
                    : 'text-base font-semibold italic text-[#6d6055]'
                }`}
              >
                {q.textEn}
              </p>
            )}

            {q.image && (
              <div className="mt-4 flex justify-center">
                <img
                  src={q.image}
                  alt={`Hình câu ${q.number}`}
                  className="max-h-60 rounded-2xl border-2 border-[#e6d1ba] bg-white object-contain p-1"
                />
              </div>
            )}
          </section>

          {/* 5 Choices A-E */}
          <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {IKMC_CHOICES.map((letter, idx) => {
              const isSelected = selected === letter;
              return (
                <button
                  key={letter}
                  type="button"
                  onClick={() =>
                    setSelections((prev) => ({
                      ...prev,
                      [q.id]: prev[q.id] === letter ? undefined : letter,
                    }))
                  }
                  className={`choice-tile ${CHOICE_TILES[idx]} flex min-h-[70px] items-center gap-3.5 px-5 py-3 text-left ${
                    isSelected ? 'scale-[1.02] bg-[#f3f0ff] ring-4 ring-[#5c4bc4]/40' : ''
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-game text-base font-black ${
                      isSelected ? 'bg-[#5c4bc4] text-white' : 'bg-[#f4ece2] text-[#4c4036]'
                    }`}
                  >
                    {letter}
                  </span>
                  <span className="font-game text-lg font-black text-[#3b3532]">
                    {q.options[idx]}
                  </span>
                </button>
              );
            })}
          </section>

          {/* Navigation controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              disabled={currentIndex === 0}
              onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              className="btn-cream px-5 py-2.5 text-sm"
            >
              <ArrowLeft size={16} />
              Câu trước
            </button>

            {selected && (
              <button
                type="button"
                onClick={() => setSelections((prev) => ({ ...prev, [q.id]: undefined }))}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/80 px-4 py-2 text-xs font-extrabold text-[#786d64] ring-1 ring-[#dfc8ae] hover:bg-white"
              >
                <Eraser size={14} />
                Bỏ chọn (để trống)
              </button>
            )}

            <button
              type="button"
              disabled={currentIndex === sortedQuestions.length - 1}
              onClick={() =>
                setCurrentIndex((i) => Math.min(sortedQuestions.length - 1, i + 1))
              }
              className="btn-game px-5 py-2.5 text-sm"
            >
              Câu tiếp
              <ArrowRight size={16} />
            </button>
          </div>

          {/* 1-30 Question Palette */}
          <div className="cream-card p-4">
            <div className="flex flex-wrap justify-center gap-1.5">
              {sortedQuestions.map((item, idx) => {
                const isCurrent = idx === currentIndex;
                const picked = selections[item.id];
                const tierColor =
                  item.points === 3
                    ? 'border-[#6ac46e]'
                    : item.points === 4
                    ? 'border-[#d7b54b]'
                    : 'border-[#db7474]';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    className={`flex h-9 w-9 flex-col items-center justify-center rounded-lg border-2 font-game text-xs font-black transition ${tierColor} ${
                      isCurrent
                        ? 'scale-110 bg-[#5c4bc4] text-white border-[#45369f]'
                        : picked
                        ? 'bg-[#e8e3ff] text-[#3f309e]'
                        : 'bg-white text-[#6c5f55] hover:bg-[#faf4ec]'
                    }`}
                  >
                    {item.number}
                  </button>
                );
              })}
            </div>
            <p className="mt-2.5 text-center text-[11px] font-bold text-[#786d64]">
              Viền xanh: 3 điểm (1–10) · Viền vàng: 4 điểm (11–20) · Viền đỏ: 5 điểm (21–30)
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'results' && attempt) {
    const tiers: IkmcPointTier[] = [3, 4, 5];
    return (
      <div className="play-canvas px-4 py-8 sm:px-6">
        <div className="mx-auto max-w-3xl space-y-6">
          <section className="quiz-banner pop-in px-6 py-8 text-center sm:px-10">
            <div className="trophy-float mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#fff3cc] text-[#c88a19] ring-4 ring-[#f3d98b]">
              <Award size={34} />
            </div>
            <p className="mt-3 font-game text-sm font-extrabold text-[#7d6854]">
              Kangaroo (IKMC) · Benjamin · {attempt.examTitle}
            </p>
            <div className="mt-2 flex items-baseline justify-center gap-2">
              <span className="font-game text-6xl font-black text-[#5c4bc4]">
                {formatIkmcScore(attempt.finalScore)}
              </span>
              <span className="font-game text-xl font-extrabold text-[#786d64]">
                / {IKMC_MAX_SCORE}
              </span>
            </div>
            <p className="mt-2 text-xs font-bold text-[#6e5f52]">
              {IKMC_BASE_SCORE} điểm cho sẵn + {formatIkmcScore(attempt.earnedPoints)} điểm đúng −{' '}
              {formatIkmcScore(attempt.penaltyPoints)} điểm trừ ={' '}
              <strong>{formatIkmcScore(attempt.finalScore)}</strong>
            </p>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatTile label="Đúng" value={`${attempt.correctCount}`} color="text-[#2f8c43]" />
              <StatTile label="Sai" value={`${attempt.wrongCount}`} color="text-[#c5414f]" />
              <StatTile label="Bỏ trống" value={`${attempt.blankCount}`} color="text-[#786d64]" />
              <StatTile label="Thời gian" value={formatTimer(attempt.durationSecondsUsed)} color="text-[#5c4bc4]" />
            </div>
          </section>

          <section className="cream-card space-y-5 p-5 sm:p-7">
            <h2 className="text-lg font-black text-[#3b3532]">Chi tiết theo phần điểm</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {tiers.map((tier) => {
                const items = attempt.answers.filter((a) => a.points === tier);
                const c = items.filter((a) => a.status === 'correct').length;
                const w = items.filter((a) => a.status === 'wrong').length;
                const b = items.filter((a) => a.status === 'blank').length;
                const net = items.reduce((sum, a) => sum + a.delta, 0);
                return (
                  <div key={tier} className="rounded-2xl border-2 border-[#ead8c4] bg-white p-4">
                    <p className="font-game text-sm font-black text-[#3b3532]">
                      Câu {tier} điểm
                    </p>
                    <p className="mt-1 text-xs font-semibold text-[#6e6258]">
                      Đúng {c} · Sai {w} · Trống {b}
                    </p>
                    <p className="mt-2 font-game text-base font-black text-[#5c4bc4]">
                      {net >= 0 ? `+${formatIkmcScore(net)}` : formatIkmcScore(net)} điểm
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <button type="button" onClick={() => setView('home')} className="btn-game flex-1 py-3.5 text-base">
                <RotateCcw size={18} />
                Về trang đề thi IKMC
              </button>
              <button
                type="button"
                onClick={() => setShowReview((v) => !v)}
                className="btn-cream flex-1 py-3.5 text-base"
              >
                <History size={18} />
                {showReview ? 'Ẩn đáp án chi tiết' : 'Xem đáp án chi tiết'}
              </button>
            </div>

            {showReview && (
              <div className="divide-y divide-[#efe2d3] rounded-2xl border-2 border-[#ead8c4] bg-white px-4">
                {attempt.answers.map((ans) => {
                  const q = sortedQuestions.find((item) => item.id === ans.questionId);
                  return (
                    <div key={ans.questionId} className="flex items-start gap-3 py-3.5">
                      <span
                        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white ${
                          ans.status === 'correct'
                            ? 'bg-[#4fb455]'
                            : ans.status === 'wrong'
                            ? 'bg-[#db7474]'
                            : 'bg-[#a99e93]'
                        }`}
                      >
                        {ans.status === 'correct' ? (
                          <Check size={15} strokeWidth={3} />
                        ) : ans.status === 'wrong' ? (
                          <X size={15} strokeWidth={3} />
                        ) : (
                          <Minus size={15} strokeWidth={3} />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-game text-sm font-extrabold text-[#3b3532]">
                          Câu {ans.number} ({ans.points}đ): {q?.textVi || ''}
                        </p>
                        <p className="mt-1 text-xs font-semibold text-[#786d64]">
                          Bạn chọn: <strong>{ans.selected ?? 'Bỏ trống'}</strong> · Đáp án đúng:{' '}
                          <strong className="text-[#2d7e3c]">{ans.correct}</strong>
                        </p>
                      </div>
                      <span className="font-game shrink-0 text-sm font-black text-[#5c4bc4]">
                        {ans.delta > 0 ? `+${formatIkmcScore(ans.delta)}` : formatIkmcScore(ans.delta)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="play-canvas px-4 py-8 sm:px-6 md:py-10">
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="quiz-banner px-6 py-7 text-center sm:px-10">
          <p className="font-game text-sm font-extrabold tracking-wide text-[#8c6443]">
            Kangaroo (IKMC) · Cấp độ Benjamin (Lớp 5–6)
          </p>
          <h1 className="mt-1 text-3xl font-black tracking-tight text-[#3b3532] sm:text-4xl">
            Luyện thi Kangaroo Song ngữ
          </h1>
          <p className="mt-2 text-sm font-semibold text-[#6e6258]">
            30 câu trắc nghiệm 5 lựa chọn (A–E) · 75 phút · Cho sẵn 30 điểm · Tối đa 150 điểm
          </p>
        </header>

        {/* Scoring Rules Table */}
        <section className="cream-card p-5 sm:p-6">
          <h2 className="text-base font-black text-[#3b3532]">Cách tính điểm IKMC lớp 5</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b-2 border-[#ead8c4] text-[#786d64]">
                  <th className="py-2 pr-3 font-extrabold">Phần</th>
                  <th className="py-2 pr-3 font-extrabold">Vị trí</th>
                  <th className="py-2 pr-3 font-extrabold">Đúng</th>
                  <th className="py-2 pr-3 font-extrabold">Sai</th>
                  <th className="py-2 font-extrabold">Bỏ trống</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0e5d8] font-semibold text-[#3b3532]">
                <tr>
                  <td className="py-2 pr-3 font-bold">Câu 3 điểm</td>
                  <td className="py-2 pr-3">Câu 1–10</td>
                  <td className="py-2 pr-3 text-[#2f8c43]">+3</td>
                  <td className="py-2 pr-3 text-[#c5414f]">−0,75</td>
                  <td className="py-2 text-[#786d64]">0</td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 font-bold">Câu 4 điểm</td>
                  <td className="py-2 pr-3">Câu 11–20</td>
                  <td className="py-2 pr-3 text-[#2f8c43]">+4</td>
                  <td className="py-2 pr-3 text-[#c5414f]">−1</td>
                  <td className="py-2 text-[#786d64]">0</td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 font-bold">Câu 5 điểm</td>
                  <td className="py-2 pr-3">Câu 21–30</td>
                  <td className="py-2 pr-3 text-[#2f8c43]">+5</td>
                  <td className="py-2 pr-3 text-[#c5414f]">−1,25</td>
                  <td className="py-2 text-[#786d64]">0</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Exam Selector */}
        <section className="cream-card space-y-4 p-5 sm:p-6">
          <h2 className="text-lg font-black text-[#3b3532]">Chọn đề thi</h2>
          {exams.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#d9c0a3] bg-white px-4 py-8 text-center text-sm font-semibold text-[#786d64]">
              Chưa có đề thi Kangaroo nào trong cơ sở dữ liệu.
            </p>
          ) : (
            <div className="space-y-3">
              {exams.map((exam) => {
                const isSelected = exam.id === activeExamId;
                return (
                  <div
                    key={exam.id}
                    onClick={() => setSelectedExamId(exam.id)}
                    className={`flex cursor-pointer flex-wrap items-center justify-between gap-3 rounded-2xl border-[3px] px-4 py-3.5 transition ${
                      isSelected
                        ? 'border-[#5c4bc4] bg-[#f4f1ff]'
                        : 'border-[#e6d2bc] bg-white hover:border-[#c9aa89]'
                    }`}
                  >
                    <div>
                      <p className="font-game text-base font-black text-[#3b3532]">
                        {exam.title}
                        {exam.year ? ` (${exam.year})` : ''}
                      </p>
                      <p className="text-xs font-semibold text-[#786d64]">
                        {exam.durationMinutes} phút
                        {exam.description ? ` · ${exam.description}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isSelected && sortedQuestions.length === 0}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isSelected && sortedQuestions.length > 0) startExam(exam);
                        else setSelectedExamId(exam.id);
                      }}
                      className="btn-game px-5 py-2.5 text-sm"
                    >
                      <Play size={16} fill="currentColor" />
                      {isSelected ? `Bắt đầu (${sortedQuestions.length} câu)` : 'Chọn đề'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Recent Attempts */}
        {attempts.length > 0 && (
          <section className="cream-card px-5 py-4 sm:px-6">
            <h3 className="text-sm font-black text-[#4d423a]">Lịch sử làm bài IKMC</h3>
            <div className="mt-2 divide-y divide-[#efe2d3]">
              {attempts.slice(0, 5).map((item) => (
                <div key={item.id} className="flex items-center justify-between py-2 text-sm">
                  <span className="font-semibold text-[#5b5048]">
                    {item.examTitle} · Đúng {item.correctCount} · Sai {item.wrongCount} · Trống{' '}
                    {item.blankCount}
                  </span>
                  <span className="font-game font-black text-[#5c4bc4]">
                    {formatIkmcScore(item.finalScore)} / {item.maxScore}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function StatTile({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="rounded-2xl border-2 border-[#ead6bf] bg-[#fffaf0] px-3 py-3 text-center">
      <p className="text-xs font-bold text-[#786d64]">{label}</p>
      <p className={`font-game mt-1 text-xl font-black ${color}`}>{value}</p>
    </div>
  );
}
