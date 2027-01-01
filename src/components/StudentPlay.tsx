import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Flame,
  RotateCcw,
  X,
} from 'lucide-react';
import type { Difficulty, HintUsageType, Question, ScoringConfig } from '../types';
import { categoryLabels, difficultyLabels } from '../data/defaultQuestions';
import { formatReadableAnswer, getStreakMultiplier } from '../logic/scoring';
import { playClick } from '../logic/sounds';

export type PlayQuestionState = {
  question: Question;
  selected: string;
  selectedItems: string[];
  matched: Record<string, string>;
  submitted: boolean;
  correct: boolean;
  firstAttempt: boolean;
  pointsDelta: number;
  hintUsed: boolean;
  hintType: HintUsageType;
};

type StudentPlayProps = {
  playState: PlayQuestionState;
  playIndex: number;
  total: number;
  score: number;
  streak: number;
  mistakes: number;
  freeHintsRemaining: number;
  difficulty: Difficulty;
  scoringConfig: ScoringConfig;
  isReviewMode?: boolean;
  update: (patch: Partial<PlayQuestionState>) => void;
  onHint: () => void;
  onSubmit: (directValue?: string) => void;
  onRetry: () => void;
  onNext: () => void;
  onExit: () => void;
};

const CHOICE_STYLES = ['choice-sky', 'choice-coral', 'choice-green', 'choice-gold'];

export function StudentPlay({
  playState,
  playIndex,
  total,
  score,
  streak,
  mistakes,
  freeHintsRemaining,
  difficulty,
  scoringConfig,
  isReviewMode = false,
  update,
  onHint,
  onSubmit,
  onRetry,
  onNext,
  onExit,
}: StudentPlayProps) {
  const { question } = playState;
  const isInstantChoice =
    question.category === 'multiple-choice' || question.category === 'true-false';
  const progressPct = total ? ((playIndex + (playState.submitted ? 1 : 0)) / total) * 100 : 0;

  const canSubmit = (() => {
    if (question.category === 'matching') {
      return Object.keys(playState.matched).length === (question.pairs?.length || 0);
    }
    if (question.category === 'sorting') {
      return playState.selectedItems.length === (question.options?.length || 0);
    }
    return Boolean(playState.selected.trim());
  })();

  const handleInstantChoice = (option: string) => {
    if (playState.submitted) return;
    update({ selected: option });
    onSubmit(option);
  };

  return (
    <div className="play-canvas flex min-h-screen flex-col px-4 py-5 sm:px-6 md:py-7">
      <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col">
        {/* Compact, non-distracting Top HUD */}
        <header className="mb-5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onExit}
            aria-label="Quay lại thiết lập"
            className="btn-cream h-11 px-3.5 text-sm"
          >
            <ArrowLeft size={17} />
            <span className="hidden sm:inline">Thoát</span>
          </button>

          {/* Center Progress + Compact Score/Streak */}
          <div className="flex flex-1 flex-col items-center gap-1.5 px-2">
            <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-extrabold sm:gap-3">
              {isReviewMode ? (
                <span className="rounded-full bg-[#fff5d6] px-3.5 py-1 text-[#8e520a] shadow-sm ring-1 ring-[#ebd195]">
                  Ôn lại câu sai · Không tính điểm, không dùng gợi ý
                </span>
              ) : (
                <>
                  <span
                    key={`score-${score}`}
                    className="stat-pop rounded-full bg-[#fffdf4] px-3 py-1 text-[#5c4bc4] shadow-sm ring-1 ring-[#e4cbb0]"
                  >
                    {score} điểm
                  </span>
                  <StreakBadge streak={streak} multiplier={getStreakMultiplier(streak, scoringConfig)} />
                  <span
                    key={`mistakes-${mistakes}`}
                    className={`rounded-full bg-[#fffdf4] px-3 py-1 text-[#786d64] shadow-sm ring-1 ring-[#e4cbb0] ${
                      mistakes > 0 ? 'stat-pop' : ''
                    }`}
                  >
                    Sai: {mistakes}
                  </span>
                </>
              )}
            </div>
            <div className="flex w-full max-w-md items-center gap-2.5">
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#e9cca9]">
                <div
                  className="h-full rounded-full bg-[#5c4bc4] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <span className="font-game text-xs font-black text-[#6c5743]">
                {playIndex + 1}/{total}
              </span>
            </div>
          </div>

          {/* Iconic Circular Blue ? Hint Button (disabled/hidden during missed-question review) */}
          {isReviewMode ? (
            <div className="w-[52px] shrink-0" aria-hidden="true" />
          ) : (
            <div className="relative flex flex-col items-center">
              <button
                type="button"
                onClick={onHint}
                disabled={playState.submitted || playState.hintUsed}
                title={
                  freeHintsRemaining > 0
                    ? `Dùng gợi ý (còn ${freeHintsRemaining} lượt miễn phí hôm nay)`
                    : `Dùng gợi ý (trừ ${scoringConfig.extraHintPenalty} điểm, câu không tính điểm)`
                }
                aria-label="Dùng gợi ý"
                className="hint-orb"
              >
                ?
              </button>
              <span
                className={`mt-1.5 rounded-full px-2 py-0.5 text-[11px] font-black shadow-sm ring-2 ring-[#fffdf4] ${
                  playState.hintUsed
                    ? 'bg-[#6f665e] text-white'
                    : freeHintsRemaining > 0
                    ? 'bg-[#4fb455] text-white'
                    : 'bg-[#d85360] text-white'
                }`}
              >
                {playState.hintUsed
                  ? 'Đã dùng'
                  : freeHintsRemaining > 0
                  ? `${freeHintsRemaining} free`
                  : `-${scoringConfig.extraHintPenalty}đ`}
              </span>
            </div>
          )}
        </header>

        {/* Main Centered Playfield */}
        <main key={question.id} className="flex flex-1 flex-col justify-center">
          {/* Question Banner (matches attached screenshot style) */}
          <div className="quiz-banner question-in mx-auto w-full max-w-3xl px-6 py-6 text-center sm:px-10 sm:py-8">
            <p className="font-game text-sm font-extrabold text-[#7d6854]">
              Câu {playIndex + 1} · {categoryLabels[question.category]} · {difficultyLabels[difficulty]}
            </p>
            <h1 className="mt-2 text-2xl font-black leading-snug text-[#3b3532] sm:text-3xl md:text-4xl">
              {question.text}
            </h1>

            {question.image && (
              <div className="mt-5 flex justify-center">
                <img
                  src={question.image}
                  alt="Minh họa câu hỏi"
                  className="max-h-56 rounded-2xl border-2 border-[#e6d1ba] object-contain bg-white p-1"
                />
              </div>
            )}

            {playState.hintUsed && !playState.submitted && (
              <p className="mt-3 inline-block rounded-full bg-[#eef7fd] px-3.5 py-1 text-xs font-extrabold text-[#2b749e]">
                {playState.hintType === 'free'
                  ? 'Đã bật gợi ý miễn phí (câu này giữ nguyên streak, vẫn tính điểm)'
                  : `Đã bật gợi ý thêm (câu này không tính điểm và -${scoringConfig.extraHintPenalty}đ)`}
              </p>
            )}
          </div>

          {/* Answer Interaction Zone */}
          <div className="mx-auto mt-8 w-full max-w-3xl">
            {question.category === 'multiple-choice' && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
                {(question.options || []).map((option, idx) => {
                  const isSelected = playState.selected === option;
                  const tileTone = CHOICE_STYLES[idx % CHOICE_STYLES.length];
                  let stateClass = tileTone;
                  if (playState.submitted) {
                    if (isSelected && playState.correct) stateClass = 'choice-correct celebrate-bounce';
                    else if (isSelected && !playState.correct) stateClass = 'choice-wrong shake-gentle';
                    else stateClass = `${tileTone} choice-dim`;
                  }
                  const staggerClass = `stagger-${(idx % 4) + 1}`;
                  return (
                    <button
                      key={`${option}-${idx}`}
                      type="button"
                      disabled={playState.submitted}
                      onClick={() => handleInstantChoice(option)}
                      className={`choice-tile ${stateClass} ${!playState.submitted ? `pop-in ${staggerClass}` : ''} flex min-h-[86px] items-center justify-center px-6 py-4 text-center sm:min-h-[104px]`}
                    >
                      <span className="font-game text-xl font-black text-[#3b3532] sm:text-2xl">
                        {option}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {question.category === 'true-false' && (
              <div className="mx-auto grid max-w-2xl grid-cols-2 gap-5">
                {(question.options?.length ? question.options : ['Đúng', 'Sai']).map(
                  (option, idx) => {
                    const isSelected = playState.selected === option;
                    const tileTone = idx === 0 ? 'choice-green' : 'choice-coral';
                    let stateClass = tileTone;
                    if (playState.submitted) {
                      if (isSelected && playState.correct) stateClass = 'choice-correct celebrate-bounce';
                      else if (isSelected && !playState.correct) stateClass = 'choice-wrong shake-gentle';
                      else stateClass = `${tileTone} choice-dim`;
                    }
                    const staggerClass = `stagger-${(idx % 2) + 1}`;
                    return (
                      <button
                        key={option}
                        type="button"
                        disabled={playState.submitted}
                        onClick={() => handleInstantChoice(option)}
                        className={`choice-tile ${stateClass} ${!playState.submitted ? `pop-in ${staggerClass}` : ''} flex min-h-[108px] items-center justify-center px-6 py-5`}
                      >
                        <span className="font-game text-2xl font-black text-[#3b3532] sm:text-3xl">
                          {option}
                        </span>
                      </button>
                    );
                  }
                )}
              </div>
            )}

            {question.category === 'missing' && (
              <div className="mx-auto max-w-md text-center">
                <input
                  autoFocus
                  type="text"
                  disabled={playState.submitted}
                  value={playState.selected}
                  onChange={(e) => update({ selected: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && canSubmit && !playState.submitted) {
                      onSubmit();
                    }
                  }}
                  placeholder="Nhập câu trả lời..."
                  className="w-full rounded-2xl border-[4px] border-[#6bc3dc] bg-[#fffdf4] px-5 py-4 text-center font-game text-3xl font-black text-[#3b3532] shadow-[0_5px_0_#4d9cb4] outline-none placeholder:text-[#b5a99c] focus:border-[#5c4bc4]"
                />
              </div>
            )}

            {question.category === 'sorting' && (
              <SortingBoard
                options={question.options || []}
                selectedItems={playState.selectedItems}
                submitted={playState.submitted}
                onChange={(items) => update({ selectedItems: items })}
              />
            )}

            {question.category === 'matching' && (
              <MatchingBoard
                pairs={question.pairs || []}
                matched={playState.matched}
                submitted={playState.submitted}
                onChange={(matched) => update({ matched })}
              />
            )}
          </div>

          {/* Feedback + Action Bar */}
          <div className="relative mx-auto mt-7 w-full max-w-3xl">
            {!isReviewMode && playState.submitted && playState.correct && playState.firstAttempt && playState.pointsDelta > 0 && (
              <span
                aria-hidden="true"
                className="score-float pointer-events-none absolute -top-6 right-6 z-20 rounded-full bg-[#4fb455] px-3 py-1 font-game text-base font-black text-white shadow-md"
              >
                +{playState.pointsDelta}
              </span>
            )}
            {playState.submitted && (
              <div
                className={`mb-4 flex items-center gap-4 rounded-2xl border-[3px] px-5 py-4 ${
                  playState.correct
                    ? 'celebrate-bounce border-[#4fb455] bg-[#eefbf0] text-[#286832]'
                    : 'shake-gentle border-[#db7474] bg-[#fff1f2] text-[#9b3540]'
                }`}
              >
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                    playState.correct
                      ? 'bg-[#4fb455] text-white'
                      : 'bg-[#db7474] text-white'
                  }`}
                >
                  {playState.correct ? <Check size={24} strokeWidth={3} /> : <X size={24} strokeWidth={3} />}
                </span>
                <div className="flex-1">
                  <p className="font-game text-lg font-black">
                    {playState.correct
                      ? playState.firstAttempt
                        ? 'Chính xác! Tuyệt vời!'
                        : 'Đúng rồi! Cố gắng giữ phong độ ở câu tiếp theo nhé.'
                      : playState.firstAttempt
                      ? 'Chưa đúng rồi! Bạn còn 1 lượt thử lại.'
                      : 'Chưa đúng ở lượt thử lại.'}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold opacity-90">
                    {isReviewMode ? (
                      playState.correct ? (
                        <>Ôn tập câu sai — không cộng thêm điểm.</>
                      ) : playState.firstAttempt ? (
                        <>Hãy suy nghĩ kỹ và thử lại lần nữa nhé!</>
                      ) : (
                        <>
                          Đáp án đúng:{' '}
                          <strong className="underline">{formatReadableAnswer(question)}</strong>
                        </>
                      )
                    ) : (
                      <>
                        {playState.correct && playState.firstAttempt && playState.pointsDelta > 0 && (
                          <>+{playState.pointsDelta} điểm</>
                        )}
                        {playState.correct && playState.firstAttempt && playState.hintType === 'paid' && (
                          <>Câu dùng gợi ý thêm: không cộng điểm (-{scoringConfig.extraHintPenalty}đ)</>
                        )}
                        {playState.correct && !playState.firstAttempt && (
                          <>Đúng ở lượt thử lại — điểm và streak không thay đổi.</>
                        )}
                        {!playState.correct && !playState.firstAttempt && (
                          <>
                            Đáp án đúng:{' '}
                            <strong className="underline">{formatReadableAnswer(question)}</strong>
                          </>
                        )}
                        {!playState.correct && playState.firstAttempt && (
                          <>Streak trở về 0. Hãy suy nghĩ kỹ và thử lại nhé!</>
                        )}
                      </>
                    )}
                  </p>
                </div>
                {playState.correct && <Check size={28} strokeWidth={3} />}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-3">
              {/* Submit button ONLY for non-instant question types */}
              {!playState.submitted && !isInstantChoice && (
                <button
                  type="button"
                  onClick={() => onSubmit()}
                  disabled={!canSubmit}
                  className="btn-game px-8 py-3.5 text-base"
                >
                  <Check size={20} />
                  Kiểm tra đáp án
                </button>
              )}

              {/* Retry button (at most once on first wrong attempt) */}
              {playState.submitted && !playState.correct && playState.firstAttempt && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="btn-cream px-6 py-3.5 text-base"
                >
                  <RotateCcw size={18} />
                  Thử lại (1 lần)
                </button>
              )}

              {/* Next Question button */}
              {playState.submitted && (
                <button
                  type="button"
                  onClick={onNext}
                  className="btn-game px-8 py-3.5 text-base"
                >
                  {playIndex === total - 1 ? 'Xem kết quả' : 'Câu tiếp theo'}
                  <ArrowRight size={20} />
                </button>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

function SortingBoard({
  options,
  selectedItems,
  submitted,
  onChange,
}: {
  options: string[];
  selectedItems: string[];
  submitted: boolean;
  onChange: (items: string[]) => void;
}) {
  // Map each selected item to a stable original option index so color & slot stay fixed
  // (handles duplicate card values cleanly without changing the string[] state shape).
  const usedIndices = new Set<number>();
  const selectedMapped = selectedItems.map((item) => {
    const origIdx = options.findIndex((opt, i) => opt === item && !usedIndices.has(i));
    if (origIdx !== -1) usedIndices.add(origIdx);
    return { item, origIdx };
  });

  return (
    <div className="space-y-4">
      <p className="text-center text-sm font-bold text-[#6e5c4c]">
        Chạm vào từng thẻ theo đúng thứ tự (chạm lại thẻ đã xếp để bỏ ra)
      </p>

      {/* Chosen slots */}
      <div className="flex min-h-[88px] flex-wrap items-center justify-center gap-3 rounded-2xl border-[3px] border-dashed border-[#c9a882] bg-[#fffdf4]/80 p-4">
        {selectedMapped.length === 0 && (
          <span className="text-sm font-bold text-[#a79583]">Thứ tự của bạn sẽ hiện ở đây...</span>
        )}
        {selectedMapped.map(({ item, origIdx }, idx) => {
          const styleClass = CHOICE_STYLES[(origIdx >= 0 ? origIdx : idx) % CHOICE_STYLES.length];
          return (
            <button
              key={`selected-${origIdx}-${idx}`}
              type="button"
              disabled={submitted}
              onClick={() => {
                playClick();
                onChange(selectedItems.filter((_, i) => i !== idx));
              }}
              className={`choice-tile pop-in ${styleClass} px-6 py-3.5 font-game text-xl font-black text-[#3b3532]`}
            >
              {item}
            </button>
          );
        })}
      </div>

      {/* Fixed-position source cards */}
      <div className="flex min-h-[70px] flex-wrap items-center justify-center gap-3">
        {options.map((opt, origIdx) => {
          const isUsed = usedIndices.has(origIdx);
          const styleClass = CHOICE_STYLES[origIdx % CHOICE_STYLES.length];
          return (
            <button
              key={`option-${origIdx}`}
              type="button"
              disabled={submitted || isUsed}
              aria-hidden={isUsed}
              tabIndex={isUsed ? -1 : 0}
              onClick={() => {
                playClick();
                onChange([...selectedItems, opt]);
              }}
              className={
                isUsed
                  ? 'pointer-events-none select-none rounded-[22px] border-[7px] border-dashed border-[#d8c1a6]/70 bg-[#fffdf4]/30 px-6 py-3.5 font-game text-xl font-black text-transparent'
                  : `choice-tile ${styleClass} px-6 py-3.5 font-game text-xl font-black text-[#3b3532]`
              }
            >
              {opt}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const PAIR_BADGE_COLORS = [
  'bg-[#6bc3dc] text-white',
  'bg-[#db7474] text-white',
  'bg-[#6ac46e] text-white',
  'bg-[#d7b54b] text-[#3b3532]',
  'bg-[#8f7ce0] text-white',
];

const PAIR_LINE_COLORS = ['#49a9c7', '#d85c5c', '#4ca952', '#c8a82e', '#7661cf'];

type LinkLine = {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
};

function MatchingBoard({
  pairs,
  matched,
  submitted,
  onChange,
}: {
  pairs: { left: string; right: string }[];
  matched: Record<string, string>;
  submitted: boolean;
  onChange: (matched: Record<string, string>) => void;
}) {
  const [activeLeft, setActiveLeft] = useState<string | null>(null);
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);
  const [lines, setLines] = useState<LinkLine[]>([]);
  const [previewLine, setPreviewLine] = useState<LinkLine | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const leftRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const rightRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const sortedRights = useMemo(
    () => [...pairs].sort((a, b) => a.right.localeCompare(b.right, 'vi')),
    [pairs]
  );
  const leftKeys = useMemo(() => pairs.map((p) => p.left), [pairs]);

  const getPairNumber = useCallback(
    (left: string) => {
      const matchedLefts = leftKeys.filter((k) => Boolean(matched[k]));
      const idx = matchedLefts.indexOf(left);
      return idx >= 0 ? idx + 1 : null;
    },
    [leftKeys, matched]
  );

  const recomputeLines = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const cRect = container.getBoundingClientRect();

    const nextLines: LinkLine[] = [];
    leftKeys.forEach((left) => {
      const right = matched[left];
      if (!right) return;
      const leftEl = leftRefs.current[left];
      const rightEl = rightRefs.current[right];
      if (!leftEl || !rightEl) return;

      const lRect = leftEl.getBoundingClientRect();
      const rRect = rightEl.getBoundingClientRect();
      const pairNum = getPairNumber(left) ?? 1;
      const color = PAIR_LINE_COLORS[(pairNum - 1) % PAIR_LINE_COLORS.length];

      nextLines.push({
        id: `${left}->${right}`,
        x1: lRect.right - cRect.left,
        y1: lRect.top + lRect.height / 2 - cRect.top,
        x2: rRect.left - cRect.left,
        y2: rRect.top + rRect.height / 2 - cRect.top,
        color,
      });
    });

    setLines(nextLines);
  }, [getPairNumber, leftKeys, matched]);

  useLayoutEffect(() => {
    recomputeLines();
  }, [recomputeLines, pairs, sortedRights, submitted]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new ResizeObserver(() => recomputeLines());
    observer.observe(container);
    window.addEventListener('resize', recomputeLines);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', recomputeLines);
    };
  }, [recomputeLines]);

  useEffect(() => {
    if (!activeLeft || !pointer || submitted || !containerRef.current) {
      setPreviewLine(null);
      return;
    }
    const leftEl = leftRefs.current[activeLeft];
    if (!leftEl) {
      setPreviewLine(null);
      return;
    }
    const cRect = containerRef.current.getBoundingClientRect();
    const lRect = leftEl.getBoundingClientRect();
    setPreviewLine({
      id: 'preview',
      x1: lRect.right - cRect.left,
      y1: lRect.top + lRect.height / 2 - cRect.top,
      x2: pointer.x,
      y2: pointer.y,
      color: '#5c4bc4',
    });
  }, [activeLeft, pointer, submitted]);

  const buildCurvePath = (line: LinkLine) => {
    const dx = Math.max(40, Math.abs(line.x2 - line.x1) * 0.5);
    return `M ${line.x1} ${line.y1} C ${line.x1 + dx} ${line.y1}, ${line.x2 - dx} ${line.y2}, ${line.x2} ${line.y2}`;
  };

  return (
    <div className="space-y-3">
      <p className="text-center text-sm font-bold text-[#6e5c4c]">
        Chạm 1 thẻ bên trái, rồi chạm thẻ tương ứng bên phải để nối cặp
      </p>
      <div
        ref={containerRef}
        onPointerMove={(e) => {
          if (!activeLeft || submitted || !containerRef.current) return;
          const rect = containerRef.current.getBoundingClientRect();
          setPointer({ x: e.clientX - rect.left, y: e.clientY - rect.top });
        }}
        onPointerLeave={() => setPointer(null)}
        className="relative grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-24"
      >
        {/* Dynamic SVG link overlay (desktop/tablet two-column layout) */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-30 hidden h-full w-full overflow-visible sm:block"
        >
          {lines.map((line) => {
            const d = buildCurvePath(line);
            return (
              <g key={line.id} className="link-fade">
                <path
                  d={d}
                  fill="none"
                  stroke="#fffdf4"
                  strokeWidth={9}
                  strokeLinecap="round"
                  opacity={0.9}
                />
                <path
                  d={d}
                  fill="none"
                  stroke={line.color}
                  strokeWidth={5}
                  strokeLinecap="round"
                />
                <circle
                  cx={line.x1}
                  cy={line.y1}
                  r={6}
                  fill={line.color}
                  stroke="#fffdf4"
                  strokeWidth={2.5}
                />
                <circle
                  cx={line.x2}
                  cy={line.y2}
                  r={6}
                  fill={line.color}
                  stroke="#fffdf4"
                  strokeWidth={2.5}
                />
              </g>
            );
          })}

          {previewLine && (
            <g>
              <path
                d={buildCurvePath(previewLine)}
                fill="none"
                stroke={previewLine.color}
                strokeWidth={4}
                strokeDasharray="8 7"
                strokeLinecap="round"
                opacity={0.85}
              />
              <circle
                cx={previewLine.x1}
                cy={previewLine.y1}
                r={6}
                fill={previewLine.color}
                stroke="#fffdf4"
                strokeWidth={2.5}
              />
            </g>
          )}
        </svg>

        {/* Left column */}
        <div className="relative z-20 space-y-3">
          {pairs.map((pair) => {
            const isSelected = activeLeft === pair.left;
            const pairNum = getPairNumber(pair.left);
            return (
              <button
                key={pair.left}
                ref={(el) => {
                  leftRefs.current[pair.left] = el;
                }}
                type="button"
                disabled={submitted}
                onClick={() => {
                  playClick();
                  setActiveLeft(isSelected ? null : pair.left);
                }}
                className={`choice-tile flex w-full items-center justify-between px-5 py-4 text-left ${
                  isSelected
                    ? 'border-[#5c4bc4] bg-[#f4f1ff] shadow-[0_5px_0_#45369f]'
                    : 'choice-sky'
                }`}
              >
                <span className="font-game text-lg font-black text-[#3b3532]">{pair.left}</span>
                {pairNum && (
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full font-game text-xs font-black ${
                      PAIR_BADGE_COLORS[(pairNum - 1) % PAIR_BADGE_COLORS.length]
                    }`}
                  >
                    {pairNum}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Right column */}
        <div className="relative z-20 space-y-3">
          {sortedRights.map((pair) => {
            const linkedLeft = Object.keys(matched).find((k) => matched[k] === pair.right);
            const pairNum = linkedLeft ? getPairNumber(linkedLeft) : null;
            return (
              <button
                key={pair.right}
                ref={(el) => {
                  rightRefs.current[pair.right] = el;
                }}
                type="button"
                disabled={submitted || (!activeLeft && !linkedLeft)}
                onClick={() => {
                  if (activeLeft) {
                    playClick();
                    const next = { ...matched };
                    Object.keys(next).forEach((k) => {
                      if (next[k] === pair.right || k === activeLeft) delete next[k];
                    });
                    next[activeLeft] = pair.right;
                    onChange(next);
                    setActiveLeft(null);
                    setPointer(null);
                  } else if (linkedLeft) {
                    playClick();
                    const next = { ...matched };
                    delete next[linkedLeft];
                    onChange(next);
                  }
                }}
                className={`choice-tile flex w-full items-center justify-between px-5 py-4 text-left ${
                  pairNum ? 'choice-green' : 'choice-gold'
                }`}
              >
                <span className="font-game text-lg font-black text-[#3b3532]">{pair.right}</span>
                {pairNum && (
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full font-game text-xs font-black ${
                      PAIR_BADGE_COLORS[(pairNum - 1) % PAIR_BADGE_COLORS.length]
                    }`}
                  >
                    {pairNum}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function StreakBadge({ streak, multiplier }: { streak: number; multiplier: number }) {
  // Visual fire tier driven by hệ số streak (multiplier)
  const tier =
    multiplier >= 2
      ? 5
      : multiplier >= 1.8
      ? 4
      : multiplier >= 1.6
      ? 3
      : multiplier >= 1.4
      ? 2
      : multiplier >= 1.2
      ? 1
      : 0;

  const pillClass =
    tier === 5
      ? 'streak-glow-5'
      : tier === 4
      ? 'streak-glow-4'
      : tier === 3
      ? 'streak-glow-3'
      : tier === 2
      ? 'streak-glow-2'
      : tier === 1
      ? 'streak-glow-1'
      : 'bg-[#fff5d6] text-[#b56a12] shadow-sm ring-1 ring-[#ebd195]';

  const flameClass =
    tier >= 4
      ? 'flame-flicker-lg'
      : tier >= 2
      ? 'flame-flicker-md'
      : tier === 1
      ? 'flame-flicker-sm'
      : '';

  const flameSize = tier >= 5 ? 18 : tier >= 3 ? 17 : tier >= 1 ? 15 : 14;
  const flameCount = tier >= 5 ? 3 : tier >= 4 ? 2 : 1;

  return (
    <span
      key={`streak-${streak}`}
      title={`Hệ số streak hiện tại: ×${multiplier}`}
      className={`stat-pop inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 transition-all duration-300 ${pillClass}`}
    >
      <span className="inline-flex items-center -space-x-1">
        {Array.from({ length: flameCount }).map((_, idx) => (
          <Flame
            key={idx}
            size={flameSize}
            fill="currentColor"
            className={`${flameClass} ${
              tier >= 3
                ? idx === 1
                  ? 'text-[#fff59d]'
                  : 'text-[#ffe082]'
                : tier >= 1
                ? 'text-[#ea6c15]'
                : 'text-[#d98a2b]'
            }`}
            style={idx > 0 ? { animationDelay: `${idx * 120}ms` } : undefined}
          />
        ))}
      </span>
      <span className="font-game font-black">Streak {streak}</span>
      {tier >= 1 && (
        <span
          className={`rounded-full px-1.5 py-0.5 text-[11px] font-black leading-none ${
            tier >= 3 ? 'bg-black/20 text-[#fffdf4]' : 'bg-[#ea6c15]/15 text-[#7c3005]'
          }`}
        >
          ×{multiplier}
        </span>
      )}
    </span>
  );
}
