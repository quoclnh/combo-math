import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  Clock,
  Eraser,
  Eye,
  History,
  Maximize2,
  Minimize2,
  Minus,
  Play,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import type {
  KangarooAttempt,
  KangarooChoice,
  KangarooExam,
  KangarooLanguage,
  KangarooPointTier,
} from '../types';
import { convexApi } from '../logic/convexApi';
import {
  KANGAROO_BASE_SCORE,
  KANGAROO_CHOICES,
  KANGAROO_MAX_SCORE,
  formatKangarooScore,
  gradeKangarooExam,
} from '../logic/kangarooScoring';
import { playFinish } from '../logic/sounds';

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

export function KangarooStudent() {
  const allExams = useQuery(convexApi.kangaroo.listExams, {});
  const exams = useMemo(
    () => (allExams ?? []).filter((e) => e.active !== false),
    [allExams]
  );
  const attempts = useQuery(convexApi.kangaroo.listAttempts, { limit: 100 }) ?? [];
  const recordAttempt = useMutation(convexApi.kangaroo.recordAttempt);

  const attemptByExamId = useMemo(() => {
    const map = new Map<string, KangarooAttempt>();
    for (const item of attempts) {
      if (!map.has(item.examId)) {
        map.set(item.examId, item);
      }
    }
    return map;
  }, [attempts]);

  const [selectedExamId, setSelectedExamId] = useState<string>('');
  const [pendingEntry, setPendingEntry] = useState<{
    mode: 'start' | 'review';
    examId: string;
    attempt?: KangarooAttempt;
  } | null>(null);
  const activeExamId = exams.some((e) => e.id === selectedExamId) ? selectedExamId : '';
  const activeExam = exams.find((e) => e.id === activeExamId) ?? null;

  const questions = useQuery(
    convexApi.kangaroo.listQuestions,
    activeExamId ? { examId: activeExamId } : 'skip'
  );

  const [view, setView] = useState<View>('home');
  const [isReadOnly, setIsReadOnly] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  // Per-question language toggle state; defaults to Vietnamese ('vi')
  const [questionLangs, setQuestionLangs] = useState<Record<string, KangarooLanguage>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selections, setSelections] = useState<Record<string, KangarooChoice | undefined>>({});
  const [secondsLeft, setSecondsLeft] = useState(75 * 60);
  const [attempt, setAttempt] = useState<KangarooAttempt | null>(null);
  const [showReview, setShowReview] = useState(false);
  const [jumpValue, setJumpValue] = useState('');

  const startedAtRef = useRef<number>(0);
  const autoSubmittedRef = useRef(false);
  const jumpInputRef = useRef<HTMLInputElement>(null);

  const sortedQuestions = useMemo(
    () => [...(questions ?? [])].sort((a, b) => a.number - b.number),
    [questions]
  );

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else {
      void document.documentElement.requestFullscreen().catch(() => {});
    }
  };

  const confirmExit = () => {
    if (isReadOnly) {
      setView('home');
      setIsReadOnly(false);
      return;
    }
    if (window.confirm('Thoát khỏi bài thi? Kết quả hiện tại sẽ không được lưu.')) {
      setView('home');
    }
  };

  const confirmSubmit = () => {
    if (isReadOnly || sortedQuestions.length === 0) return;
    const answeredCount = sortedQuestions.filter((item) => Boolean(selections[item.id])).length;
    const blankCount = sortedQuestions.length - answeredCount;
    const ok = window.confirm(
      blankCount > 0
        ? `Nộp bài ngay? Bạn đã làm ${answeredCount} câu và bỏ trống ${blankCount} câu (không bị trừ điểm).`
        : 'Bạn đã làm đủ tất cả câu hỏi. Nộp bài ngay?'
    );
    if (ok) finishExam();
  };

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(jumpValue.trim());
    if (!Number.isFinite(num)) return;
    const idx = sortedQuestions.findIndex((item) => item.number === num);
    if (idx !== -1) {
      setCurrentIndex(idx);
      setJumpValue('');
      jumpInputRef.current?.blur();
    }
  };

  useEffect(() => {
    if (view !== 'exam' || sortedQuestions.length === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';

      // Submit exam: Ctrl+Enter / Cmd+Enter works even from inputs
      if (!isReadOnly && (e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        confirmSubmit();
        return;
      }

      if (isTyping) {
        if (e.key === 'Escape') {
          setJumpValue('');
          target?.blur();
        }
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const q = sortedQuestions[currentIndex];
      if (!q) return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setCurrentIndex((i) => Math.min(sortedQuestions.length - 1, i + 1));
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setCurrentIndex((i) => Math.max(0, i - 1));
        return;
      }
      if (!isReadOnly && (e.key === 'Backspace' || e.key === 'Delete')) {
        e.preventDefault();
        setSelections((prev) => ({ ...prev, [q.id]: undefined }));
        return;
      }

      const upper = e.key.toUpperCase();
      if (!isReadOnly && KANGAROO_CHOICES.includes(upper as KangarooChoice)) {
        e.preventDefault();
        const choice = upper as KangarooChoice;
        setSelections((prev) => ({
          ...prev,
          [q.id]: prev[q.id] === choice ? undefined : choice,
        }));
        return;
      }

      if (upper === 'G') {
        e.preventDefault();
        jumpInputRef.current?.focus();
        jumpInputRef.current?.select();
        return;
      }
      if (upper === 'F') {
        e.preventDefault();
        toggleFullscreen();
        return;
      }
      if (upper === 'H') {
        e.preventDefault();
        confirmExit();
        return;
      }
      if (upper === 'L' && q.textEn?.trim()) {
        e.preventDefault();
        setQuestionLangs((prev) => ({
          ...prev,
          [q.id]: (prev[q.id] ?? 'vi') === 'vi' ? 'en' : 'vi',
        }));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, currentIndex, sortedQuestions, selections]);

  const finishExam = () => {
    if (!activeExam || sortedQuestions.length === 0) return;
    playFinish();
    const elapsed = Math.min(
      activeExam.durationMinutes * 60,
      Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000))
    );
    const graded = gradeKangarooExam({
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
    if (view !== 'exam' || isReadOnly) return;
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
  }, [view, isReadOnly, activeExam?.id, sortedQuestions.length, selections]);

  const openStartView = (exam: KangarooExam) => {
    setIsReadOnly(false);
    setSelections({});
    setQuestionLangs({});
    setCurrentIndex(0);
    setSecondsLeft(exam.durationMinutes * 60);
    startedAtRef.current = Date.now();
    autoSubmittedRef.current = false;
    setShowReview(false);
    setView('exam');
  };

  const openReviewView = (prevAttempt: KangarooAttempt) => {
    const savedSelections: Record<string, KangarooChoice | undefined> = {};
    for (const entry of prevAttempt.answers) {
      if (entry.selected) {
        savedSelections[entry.questionId] = entry.selected;
      }
    }
    setIsReadOnly(true);
    setSelections(savedSelections);
    setQuestionLangs({});
    setCurrentIndex(0);
    setShowReview(false);
    setView('exam');
  };

  useEffect(() => {
    if (!pendingEntry) return;
    if (activeExamId !== pendingEntry.examId || questions === undefined) return;
    const exam = exams.find((e) => e.id === pendingEntry.examId);
    if (!exam || questions.length === 0) {
      setPendingEntry(null);
      return;
    }
    if (pendingEntry.mode === 'review' && pendingEntry.attempt) {
      openReviewView(pendingEntry.attempt);
    } else if (pendingEntry.mode === 'start') {
      openStartView(exam);
    }
    setPendingEntry(null);
  }, [pendingEntry, activeExamId, questions, exams]);

  const startExam = (exam: KangarooExam) => {
    if (attemptByExamId.has(exam.id)) return;
    if (activeExamId === exam.id && questions && questions.length > 0) {
      openStartView(exam);
      return;
    }
    setSelectedExamId(exam.id);
    setPendingEntry({ mode: 'start', examId: exam.id });
  };

  const reviewExam = (exam: KangarooExam, prevAttempt: KangarooAttempt) => {
    if (activeExamId === exam.id && questions && questions.length > 0) {
      openReviewView(prevAttempt);
      return;
    }
    setSelectedExamId(exam.id);
    setPendingEntry({ mode: 'review', examId: exam.id, attempt: prevAttempt });
  };

  if (view === 'exam' && activeExam && sortedQuestions.length > 0) {
    const q = sortedQuestions[currentIndex];
    const selected = selections[q.id];
    const activeLang: KangarooLanguage = questionLangs[q.id] ?? 'vi';
    const hasEnglish = Boolean(q.textEn?.trim());
    const answeredCount = sortedQuestions.filter((item) => Boolean(selections[item.id])).length;
    const isLowTime = secondsLeft <= 300;
    const reviewAttempt = isReadOnly ? attemptByExamId.get(activeExam.id) : undefined;
    const reviewByQuestionId = new Map(
      (reviewAttempt?.answers ?? []).map((entry) => [entry.questionId, entry])
    );
    const currentReviewEntry = reviewByQuestionId.get(q.id);

    return (
      <div className="play-canvas flex min-h-screen flex-col px-4 py-3.5 sm:px-6">
        <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-3.5">
          {/* Top Exam HUD */}
          <header className="flex flex-wrap items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={confirmExit}
              className="btn-cream px-3 py-1.5 text-sm"
            >
              <ArrowLeft size={15} />
              <span>Thoát</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {isReadOnly ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eaf8ed] px-3.5 py-1 font-game text-xs font-black text-[#267139] ring-2 ring-[#8fd49c]">
                  <Eye size={14} />
                  Chế độ xem lại (chỉ đọc)
                </span>
              ) : (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-game text-sm font-black shadow-sm ring-2 ${
                    isLowTime
                      ? 'bg-[#fff0f2] text-[#b42334] ring-[#e36b78]'
                      : 'bg-[#fffdf4] text-[#3b3532] ring-[#e2c6a6]'
                  }`}
                >
                  <Clock size={15} />
                  {formatTimer(secondsLeft)}
                </span>
              )}
              <span className="rounded-full bg-[#fffdf4] px-3 py-1 text-xs font-extrabold text-[#5c4bc4] ring-1 ring-[#e2c6a6]">
                Đã làm: {answeredCount}/{sortedQuestions.length}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleFullscreen}
                title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
                aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
                className="btn-cream h-9 w-9 p-0"
              >
                {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
              </button>
              {!isReadOnly && (
                <button
                  type="button"
                  onClick={confirmSubmit}
                  className="btn-game px-4 py-1.5 text-sm"
                >
                  <Send size={14} />
                  <span>Nộp bài</span>
                </button>
              )}
            </div>
          </header>

          {/* Main 2-column exam layout: Question left, Palette right */}
          <div className="grid flex-1 items-start gap-4 lg:grid-cols-[1fr_268px]">
            <main className="flex flex-col gap-3.5">
              {/* Slightly compact Question Card with per-question VI / EN toggle */}
              <section key={q.id} className="quiz-banner question-in px-5 py-4 sm:px-7 sm:py-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-game text-sm font-black text-[#7d6854]">
                      Câu {q.number} / {sortedQuestions.length}
                    </span>
                    <span className="rounded-full bg-[#f3f0ff] px-2.5 py-0.5 font-game text-xs font-black text-[#5c4bc4]">
                      {q.points} điểm
                    </span>
                    {isReadOnly && currentReviewEntry && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-game text-xs font-black ${
                          currentReviewEntry.status === 'correct'
                            ? 'bg-[#eaf8ed] text-[#1e6a32] ring-1 ring-[#8fd49c]'
                            : currentReviewEntry.status === 'wrong'
                            ? 'bg-[#fff0f2] text-[#b42334] ring-1 ring-[#e89ea7]'
                            : 'bg-[#f1ece6] text-[#6d6258] ring-1 ring-[#d3c7ba]'
                        }`}
                      >
                        {currentReviewEntry.status === 'correct' ? (
                          <>
                            <Check size={12} strokeWidth={3} />
                            Đúng (+{formatKangarooScore(currentReviewEntry.delta)}đ)
                          </>
                        ) : currentReviewEntry.status === 'wrong' ? (
                          <>
                            <X size={12} strokeWidth={3} />
                            Sai ({formatKangarooScore(currentReviewEntry.delta)}đ)
                          </>
                        ) : (
                          <>
                            <Minus size={12} strokeWidth={3} />
                            Bỏ trống (0đ)
                          </>
                        )}
                      </span>
                    )}
                  </div>

                  {/* Per-question VI / EN toggle (defaults to VI) */}
                  {hasEnglish && (
                    <div
                      className="inline-flex rounded-xl border-2 border-[#e0c7aa] bg-[#fffaf0] p-0.5"
                      role="group"
                      aria-label="Chọn ngôn ngữ cho câu hỏi"
                    >
                      <button
                        type="button"
                        onClick={() => setQuestionLangs((prev) => ({ ...prev, [q.id]: 'vi' }))}
                        className={`rounded-lg px-2.5 py-0.5 font-game text-xs font-black transition ${
                          activeLang === 'vi'
                            ? 'bg-[#5c4bc4] text-white'
                            : 'text-[#6e5f52] hover:bg-[#f4e7d6]'
                        }`}
                      >
                        VI
                      </button>
                      <button
                        type="button"
                        onClick={() => setQuestionLangs((prev) => ({ ...prev, [q.id]: 'en' }))}
                        className={`rounded-lg px-2.5 py-0.5 font-game text-xs font-black transition ${
                          activeLang === 'en'
                            ? 'bg-[#5c4bc4] text-white'
                            : 'text-[#6e5f52] hover:bg-[#f4e7d6]'
                        }`}
                      >
                        EN
                      </button>
                    </div>
                  )}
                </div>

                <h1 className="mt-3 text-lg font-black leading-snug text-[#3b3532] sm:text-xl">
                  {activeLang === 'en' && q.textEn ? q.textEn : q.textVi}
                </h1>

                {q.image && (
                  <div className="mt-3 flex justify-center">
                    <img
                      src={q.image}
                      alt={`Hình câu ${q.number}`}
                      className="max-h-52 rounded-xl border-2 border-[#e6d1ba] bg-white object-contain p-1"
                    />
                  </div>
                )}
              </section>

              {/* 5 Choices A-E */}
              <section className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {KANGAROO_CHOICES.map((letter, idx) => {
                  const isSelected = selected === letter;
                  const reviewStatus = isReadOnly && isSelected ? currentReviewEntry?.status : undefined;
                  const selectedRing =
                    reviewStatus === 'correct'
                      ? 'bg-[#eaf8ed] ring-4 ring-[#4fb455]/50'
                      : reviewStatus === 'wrong'
                      ? 'bg-[#fff0f2] ring-4 ring-[#db7474]/50'
                      : 'scale-[1.01] bg-[#f3f0ff] ring-4 ring-[#5c4bc4]/40';
                  const badgeColor =
                    reviewStatus === 'correct'
                      ? 'bg-[#4fb455] text-white'
                      : reviewStatus === 'wrong'
                      ? 'bg-[#db7474] text-white'
                      : isSelected
                      ? 'bg-[#5c4bc4] text-white'
                      : 'bg-[#f4ece2] text-[#4c4036]';
                  return (
                    <button
                      key={letter}
                      type="button"
                      disabled={isReadOnly}
                      onClick={() => {
                        if (isReadOnly) return;
                        setSelections((prev) => ({
                          ...prev,
                          [q.id]: prev[q.id] === letter ? undefined : letter,
                        }));
                      }}
                      className={`choice-tile ${CHOICE_TILES[idx]} flex min-h-[56px] items-center gap-3 px-4 py-2.5 text-left ${
                        isSelected ? selectedRing : ''
                      } ${isReadOnly ? 'cursor-default' : ''}`}
                    >
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-game text-sm font-black ${badgeColor}`}
                      >
                        {letter}
                      </span>
                      <span className="flex flex-1 flex-col items-start gap-1.5">
                        {q.optionImages?.[idx] && (
                          <img
                            src={q.optionImages[idx]}
                            alt={`Lựa chọn ${letter}`}
                            className="max-h-24 rounded-lg border border-[#e6d1ba] bg-white object-contain p-0.5"
                          />
                        )}
                        {q.options[idx] && (
                          <span className="font-game text-base font-black text-[#3b3532] sm:text-lg">
                            {q.options[idx]}
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </section>

              {/* Navigation controls */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <button
                  type="button"
                  disabled={currentIndex === 0}
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                  className="btn-cream px-4 py-2 text-sm"
                >
                  <ArrowLeft size={15} />
                  <span>Câu trước</span>
                </button>

                {!isReadOnly && selected && (
                  <button
                    type="button"
                    onClick={() => setSelections((prev) => ({ ...prev, [q.id]: undefined }))}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white/85 px-3.5 py-1.5 text-xs font-extrabold text-[#786d64] ring-1 ring-[#dfc8ae] hover:bg-white"
                  >
                    <Eraser size={14} />
                    <span>Bỏ chọn</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={currentIndex === sortedQuestions.length - 1}
                  onClick={() =>
                    setCurrentIndex((i) => Math.min(sortedQuestions.length - 1, i + 1))
                  }
                  className="btn-game px-4 py-2 text-sm"
                >
                  <span>Câu tiếp</span>
                  <ArrowRight size={15} />
                </button>
              </div>
            </main>

            {/* Right-side sticky Question List & Shortcuts */}
            <aside className="cream-card space-y-4 p-4 lg:sticky lg:top-5">
              <div className="flex items-center justify-between">
                <h2 className="font-game text-sm font-black text-[#3b3532]">Danh sách câu</h2>
                <span className="text-xs font-bold text-[#786d64]">
                  {answeredCount}/{sortedQuestions.length}
                </span>
              </div>

              <div className="grid grid-cols-5 gap-2">
                {sortedQuestions.map((item, idx) => {
                  const isCurrent = idx === currentIndex;
                  const picked = selections[item.id];
                  const entry = reviewByQuestionId.get(item.id);
                  const tierColor =
                    item.points === 3
                      ? 'border-[#6ac46e]'
                      : item.points === 4
                      ? 'border-[#d7b54b]'
                      : 'border-[#db7474]';

                  let cellClass = '';
                  if (isReadOnly && entry) {
                    const statusStyle =
                      entry.status === 'correct'
                        ? 'border-[#4fb455] bg-[#eaf8ed] text-[#1e6a32]'
                        : entry.status === 'wrong'
                        ? 'border-[#db7474] bg-[#fff0f2] text-[#b42334]'
                        : 'border-[#bfb3a6] bg-[#f1ece6] text-[#6d6258]';
                    cellClass = `${statusStyle} ${isCurrent ? 'scale-105 ring-2 ring-[#5c4bc4]' : ''}`;
                  } else {
                    cellClass = `${tierColor} ${
                      isCurrent
                        ? 'scale-105 border-[#45369f] bg-[#5c4bc4] text-white'
                        : picked
                        ? 'bg-[#e8e3ff] text-[#3f309e]'
                        : 'bg-white text-[#6c5f55] hover:bg-[#faf4ec]'
                    }`;
                  }

                  const statusLabel =
                    isReadOnly && entry
                      ? entry.status === 'correct'
                        ? ' — Đúng'
                        : entry.status === 'wrong'
                        ? ' — Sai'
                        : ' — Bỏ trống'
                      : picked
                      ? ` — Đã chọn ${picked}`
                      : ' — Chưa làm';

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setCurrentIndex(idx)}
                      title={`Câu ${item.number} (${item.points} điểm)${statusLabel}`}
                      className={`flex h-9 w-full items-center justify-center rounded-lg border-2 font-game text-xs font-black transition ${cellClass}`}
                    >
                      {item.number}
                    </button>
                  );
                })}
              </div>

              {isReadOnly ? (
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-bold text-[#786d64]">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-sm border border-[#4fb455] bg-[#eaf8ed]" />
                    Đúng
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-sm border border-[#db7474] bg-[#fff0f2]" />
                    Sai
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-sm border border-[#bfb3a6] bg-[#f1ece6]" />
                    Bỏ trống
                  </span>
                </div>
              ) : (
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-bold text-[#786d64]">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-sm border-2 border-[#6ac46e]" />3đ
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-sm border-2 border-[#d7b54b]" />4đ
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-sm border-2 border-[#db7474]" />5đ
                  </span>
                </div>
              )}

              {/* Jump to question form */}
              <form onSubmit={handleJumpSubmit} className="border-t border-[#efe2d3] pt-3">
                <input
                  ref={jumpInputRef}
                  type="number"
                  min={1}
                  max={30}
                  value={jumpValue}
                  onChange={(e) => setJumpValue(e.target.value)}
                  placeholder="Tới câu..."
                  aria-label="Nhảy tới số câu"
                  className="w-full rounded-xl border-2 border-[#e0c7aa] bg-white px-3 py-1.5 font-game text-xs font-bold text-[#3b3532] outline-none focus:border-[#5c4bc4]"
                />
              </form>

              {/* Compact Keyboard Shortcuts Legend */}
              <div className="space-y-1.5 border-t border-[#efe2d3] pt-3 text-[11px] font-semibold text-[#6e6258]">
                <ShortcutRow keys="A–E" label="Chọn đáp án" />
                <ShortcutRow keys="⌫" label="Bỏ chọn" />
                <ShortcutRow keys="← / →" label="Câu trước / tiếp" />
                <ShortcutRow keys="G" label="Nhảy tới câu" />
                <ShortcutRow keys="L" label="Đổi ngôn ngữ" />
                <ShortcutRow keys="F" label="Toàn màn hình" />
                <ShortcutRow keys="Ctrl + ↵" label="Nộp bài" />
                <ShortcutRow keys="H" label="Về trang chủ" />
              </div>
            </aside>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'results' && attempt) {
    const tiers: KangarooPointTier[] = [3, 4, 5];
    return (
      <div className="play-canvas px-4 py-8 sm:px-6">
        <div className="mx-auto max-w-3xl space-y-6">
          <section className="quiz-banner pop-in px-6 py-8 text-center sm:px-10">
            <div className="trophy-float mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#fff3cc] text-[#c88a19] ring-4 ring-[#f3d98b]">
              <Award size={34} />
            </div>
            <p className="mt-3 font-game text-sm font-extrabold text-[#7d6854]">
              Kangaroo · Benjamin · {attempt.examTitle}
            </p>
            <div className="mt-2 flex items-baseline justify-center gap-2">
              <span className="font-game text-6xl font-black text-[#5c4bc4]">
                {formatKangarooScore(attempt.finalScore)}
              </span>
              <span className="font-game text-xl font-extrabold text-[#786d64]">
                / {KANGAROO_MAX_SCORE}
              </span>
            </div>
            <p className="mt-2 text-xs font-bold text-[#6e5f52]">
              {KANGAROO_BASE_SCORE} điểm cho sẵn + {formatKangarooScore(attempt.earnedPoints)} điểm
              đúng − {formatKangarooScore(attempt.penaltyPoints)} điểm trừ ={' '}
              <strong>{formatKangarooScore(attempt.finalScore)}</strong>
            </p>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatTile label="Đúng" value={`${attempt.correctCount}`} color="text-[#2f8c43]" />
              <StatTile label="Sai" value={`${attempt.wrongCount}`} color="text-[#c5414f]" />
              <StatTile label="Bỏ trống" value={`${attempt.blankCount}`} color="text-[#786d64]" />
              <StatTile
                label="Thời gian"
                value={formatTimer(attempt.durationSecondsUsed)}
                color="text-[#5c4bc4]"
              />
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
                      {net >= 0 ? `+${formatKangarooScore(net)}` : formatKangarooScore(net)} điểm
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => setView('home')}
                className="btn-game flex-1 py-3.5 text-base"
              >
                <RotateCcw size={18} />
                Về trang đề thi Kangaroo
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
                        {ans.delta > 0
                          ? `+${formatKangarooScore(ans.delta)}`
                          : formatKangarooScore(ans.delta)}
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
            Cấp độ Benjamin (Lớp 5–6)
          </p>
          <h1 className="mt-1 text-3xl font-black tracking-tight text-[#3b3532] sm:text-4xl">
            Luyện thi Kangaroo
          </h1>
          <p className="mt-2 text-sm font-semibold text-[#6e6258]">
            30 câu trắc nghiệm 5 lựa chọn (A–E) · 75 phút
          </p>
          <p className="mt-2 text-xs font-semibold text-[#6e6258]">
            Có sẵn 30 điểm · Tối đa 150 điểm
          </p>
        </header>

        {/* Scoring Rules Table */}
        <section className="cream-card p-5 sm:p-6">
          <h2 className="text-base font-black text-[#3b3532]">Cách tính điểm Kangaroo lớp 5</h2>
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

        {/* Exam List */}
        <section className="cream-card space-y-4 p-5 sm:p-6">
          <h2 className="text-lg font-black text-[#3b3532]">Danh sách đề thi</h2>
          {exams.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#d9c0a3] bg-white px-4 py-8 text-center text-sm font-semibold text-[#786d64]">
              Chưa có đề thi Kangaroo nào.
            </p>
          ) : (
            <div className="space-y-3">
              {exams.map((exam) => {
                const doneAttempt = attemptByExamId.get(exam.id);
                const isDone = Boolean(doneAttempt);
                const isLoadingThis = pendingEntry?.examId === exam.id;
                return (
                  <div
                    key={exam.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-[3px] border-[#e6d2bc] bg-white px-4 py-3.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-game text-base font-black text-[#3b3532]">
                          {exam.title}
                          {exam.year ? ` (${exam.year})` : ''}
                        </p>
                        {isDone ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#eaf8ed] px-2.5 py-0.5 text-[11px] font-extrabold text-[#267139] ring-1 ring-[#9bd6a7]">
                            <Check size={12} strokeWidth={3} />
                            Đã làm
                          </span>
                        ) : (
                          <span className="rounded-full bg-[#f5efe8] px-2.5 py-0.5 text-[11px] font-extrabold text-[#786d64] ring-1 ring-[#e2d4c3]">
                            Chưa làm
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-semibold text-[#786d64]">
                        {exam.durationMinutes} phút
                        {exam.description ? ` · ${exam.description}` : ''}
                      </p>
                    </div>
                    {isDone && doneAttempt ? (
                      <button
                        type="button"
                        disabled={Boolean(pendingEntry)}
                        onClick={() => reviewExam(exam, doneAttempt)}
                        className="btn-cream px-5 py-2.5 text-sm"
                      >
                        <Eye size={16} />
                        {isLoadingThis ? 'Đang tải...' : 'Xem lại'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={Boolean(pendingEntry)}
                        onClick={() => startExam(exam)}
                        className="btn-game px-5 py-2.5 text-sm"
                      >
                        <Play size={16} fill="currentColor" />
                        {isLoadingThis ? 'Đang tải...' : 'Bắt đầu'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Recent Attempts */}
        {attempts.length > 0 && (
          <section className="cream-card px-5 py-4 sm:px-6">
            <h3 className="text-sm font-black text-[#4d423a]">Lịch sử làm bài Kangaroo</h3>
            <div className="mt-2 divide-y divide-[#efe2d3]">
              {attempts.slice(0, 5).map((item) => (
                <div key={item.id} className="flex items-center justify-between py-2 text-sm">
                  <span className="font-semibold text-[#5b5048]">
                    {item.examTitle} · Đúng {item.correctCount} · Sai {item.wrongCount} · Trống{' '}
                    {item.blankCount}
                  </span>
                  <span className="font-game font-black text-[#5c4bc4]">
                    {formatKangarooScore(item.finalScore)} / {item.maxScore}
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

function Kbd({ children, dark = false }: { children: React.ReactNode; dark?: boolean }) {
  return (
    <kbd
      className={`hidden rounded px-1.5 py-0.5 font-sans text-[10px] font-extrabold leading-none sm:inline-block ${
        dark
          ? 'bg-white/20 text-white'
          : 'border border-[#d8be9f] bg-[#faf2e6] text-[#6d5c4c]'
      }`}
    >
      {children}
    </kbd>
  );
}

function ShortcutRow({ keys, label }: { keys: string; label: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span>{label}</span>
      <Kbd>{keys}</Kbd>
    </div>
  );
}
