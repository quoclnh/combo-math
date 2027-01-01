import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AppConfig,
  Category,
  DailyHintLog,
  Difficulty,
  Lesson,
  Question,
  Records,
  SessionAnswer,
  SessionReport,
} from './types';
import { CATEGORY_ORDER, defaultConfig, initialRecords } from './data/defaultQuestions';
import { calculatePoints, checkQuestionAnswer, formatReadableAnswer, getStreakMultiplier } from './logic/scoring';
import { playClick, playCorrect, playFinish, playHint, playStreak, playWrong } from './logic/sounds';
import {
  consumeHint,
  evaluateAttemptOutcome,
  getFreeHintsRemaining,
  getTodayKey,
} from './logic/hints';
import { filterQuestionsForSession, getActiveLessonIds } from './logic/lessonFilter';
import { isConvexConfigured } from './logic/convexApi';
import { ConvexBridge, type ConvexSyncHandlers } from './components/ConvexBridge';
import { ConvexErrorBoundary } from './components/ConvexErrorBoundary';
import { StudentSetup } from './components/StudentSetup';
import { StudentPlay, type PlayQuestionState } from './components/StudentPlay';
import { StudentResults } from './components/StudentResults';
import { TeacherAdmin } from './components/TeacherAdmin';
import { KangarooStudent } from './components/KangarooStudent';

type StudentView = 'setup' | 'play' | 'results';

function isAdminPath(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return normalized === '/admin' || normalized.startsWith('/admin/');
}

function isMathPath(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return normalized === '/math' || normalized.startsWith('/math/');
}

function isKangarooPath(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return normalized === '/kangaroo' || normalized.startsWith('/kangaroo/');
}

function createPlayState(question: Question): PlayQuestionState {
  return {
    question,
    selected: '',
    selectedItems: [],
    matched: {},
    submitted: false,
    correct: false,
    firstAttempt: true,
    pointsDelta: 0,
    hintUsed: false,
    hintType: 'none',
  };
}

function App() {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [config, setConfig] = useState<AppConfig>(defaultConfig);
  const [records, setRecords] = useState<Records>(initialRecords);
  const [history, setHistory] = useState<SessionReport[]>([]);
  const [hintLog, setHintLog] = useState<DailyHintLog>(() => ({ date: getTodayKey(), used: 0 }));

  // Student session state
  const [studentView, setStudentView] = useState<StudentView>('setup');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [orderedCategories, setOrderedCategories] = useState<Category[]>(CATEGORY_ORDER);
  const [questionsPerCategory, setQuestionsPerCategory] = useState<number>(
    defaultConfig.lesson.questionsPerCategory
  );

  // Sync default question count per category when config loads/changes from Convex
  useEffect(() => {
    const nextDefault = config.lesson.questionsPerCategory;
    if (typeof nextDefault === 'number' && nextDefault >= 1) {
      setQuestionsPerCategory(nextDefault);
    }
  }, [config.lesson.questionsPerCategory]);

  const [playQuestions, setPlayQuestions] = useState<Question[]>([]);
  const [playIndex, setPlayIndex] = useState(0);
  const [playState, setPlayState] = useState<PlayQuestionState | null>(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [sessionAnswers, setSessionAnswers] = useState<SessionAnswer[]>([]);
  const [lastReport, setLastReport] = useState<SessionReport | null>(null);
  const [isReviewMode, setIsReviewMode] = useState(false);
  const [missedQuestions, setMissedQuestions] = useState<Question[]>([]);
  const convexHandlersRef = useRef<ConvexSyncHandlers | null>(null);

  const registerConvexHandlers = useCallback((handlers: ConvexSyncHandlers | null) => {
    convexHandlersRef.current = handlers;
  }, []);

  const handleSetLessons: React.Dispatch<React.SetStateAction<Lesson[]>> = useCallback(
    (updater) => {
      setLessons((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        convexHandlersRef.current?.saveLessons(next);
        return next;
      });
    },
    []
  );

  const handleSetQuestions: React.Dispatch<React.SetStateAction<Question[]>> = useCallback(
    (updater) => {
      setQuestions((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        convexHandlersRef.current?.saveQuestions(next);
        return next;
      });
    },
    []
  );

  const handleSetConfig: React.Dispatch<React.SetStateAction<AppConfig>> = useCallback(
    (updater) => {
      setConfig((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        convexHandlersRef.current?.saveConfig(next);
        return next;
      });
    },
    []
  );

  const bridge = isConvexConfigured ? (
    <ConvexErrorBoundary>
      <ConvexBridge
        onLessons={setLessons}
        onQuestions={setQuestions}
        onConfig={setConfig}
        onRecords={setRecords}
        onHistory={setHistory}
        onHintLog={setHintLog}
        onRegisterHandlers={registerConvexHandlers}
      />
    </ConvexErrorBoundary>
  ) : null;

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  if (!isConvexConfigured) {
    return (
      <div className="play-canvas flex min-h-screen items-center justify-center p-6">
        <div className="cream-card max-w-lg p-6 text-center">
          <h1 className="font-game text-2xl font-black text-[#3b3532]">
            Chưa cấu hình Convex
          </h1>
          <p className="mt-2 text-sm text-[#6e6258]">
            Vui lòng đặt biến môi trường{' '}
            <code className="rounded bg-[#f5e7d5] px-1.5 py-0.5 font-bold">VITE_CONVEX_URL</code>{' '}
            để kết nối cơ sở dữ liệu.
          </p>
        </div>
      </div>
    );
  }

  // Separate Kangaroo (Benjamin) practice endpoint at /kangaroo
  if (isKangarooPath(pathname)) {
    return (
      <ConvexErrorBoundary>
        <KangarooStudent />
      </ConvexErrorBoundary>
    );
  }

  // Separate Teacher Workspace at /admin
  if (isAdminPath(pathname)) {
    return (
      <>
        {bridge}
        <TeacherAdmin
          lessons={lessons}
          setLessons={handleSetLessons}
          questions={questions}
          setQuestions={handleSetQuestions}
          config={config}
          setConfig={handleSetConfig}
        />
      </>
    );
  }

  // Empty root path "/" (and unknown paths) render nothing; Math practice lives at /math
  if (!isMathPath(pathname)) {
    return null;
  }

  const freeHintsRemaining = getFreeHintsRemaining(hintLog, config.scoring);

  const moveCategory = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= orderedCategories.length) return;
    const next = [...orderedCategories];
    [next[index], next[target]] = [next[target], next[index]];
    setOrderedCategories(next);
  };

  const startSession = () => {
    const pool = filterQuestionsForSession(questions, config, lessons);

    const sessionQuestions = orderedCategories.flatMap((category) =>
      pool
        .filter((q) => q.category === category && q.difficulty === difficulty)
        .slice(0, questionsPerCategory)
    );

    if (sessionQuestions.length === 0) return;

    playClick();
    setPlayQuestions(sessionQuestions);
    setMissedQuestions([]);
    setIsReviewMode(false);
    setPlayIndex(0);
    setPlayState(createPlayState(sessionQuestions[0]));
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setMistakes(0);
    setHintsUsed(0);
    setSessionAnswers([]);
    setStudentView('play');
  };

  const startMissedReview = () => {
    if (missedQuestions.length === 0) return;
    setIsReviewMode(true);
    setPlayIndex(0);
    setPlayState(createPlayState(missedQuestions[0]));
    setStudentView('play');
  };

  const updatePlayState = (patch: Partial<PlayQuestionState>) => {
    setPlayState((current) => (current ? { ...current, ...patch } : current));
  };

  const handleUseHint = () => {
    if (isReviewMode || !playState || playState.submitted || playState.hintUsed) return;
    playHint();
    const { nextLog, hintType } = consumeHint(hintLog, config.scoring);
    setHintLog(nextLog);
    convexHandlersRef.current?.saveDailyHintLog(nextLog);
    setHintsUsed((value) => value + 1);
    updatePlayState({ hintUsed: true, hintType });
  };

  const getSubmittedValue = (state: PlayQuestionState, directValue?: string): string => {
    if (directValue !== undefined) return directValue;
    if (state.question.category === 'matching') {
      return Object.entries(state.matched)
        .map(([left, right]) => `${left}=${right}`)
        .join('|');
    }
    if (state.question.category === 'sorting') {
      return state.selectedItems.join('|');
    }
    return state.selected;
  };

  const handleSubmit = (directValue?: string) => {
    if (!playState || playState.submitted) return;
    const { question } = playState;
    const value = getSubmittedValue(playState, directValue);
    const isCorrect = checkQuestionAnswer(question, value);
    const isFirstAttempt = playState.firstAttempt;

    // Review mode: no additional points, no streak changes, no hints, no record updates
    if (isReviewMode) {
      if (isCorrect) playCorrect();
      else playWrong();
      updatePlayState({
        selected: directValue !== undefined ? directValue : playState.selected,
        submitted: true,
        correct: isCorrect,
        pointsDelta: 0,
      });
      return;
    }

    const outcome = evaluateAttemptOutcome({
      isCorrect,
      isFirstAttempt,
      hintType: playState.hintType,
      currentStreak: streak,
      currentScore: score,
      calculateEarnedPoints: (streakForMult) =>
        calculatePoints(difficulty, streakForMult, config.scoring),
      extraHintPenalty: config.scoring.extraHintPenalty,
    });

    if (isCorrect) {
      playCorrect();
      playStreak(getStreakMultiplier(outcome.nextStreak, config.scoring));
    } else {
      playWrong();
    }

    setScore(outcome.nextScore);
    setStreak(outcome.nextStreak);
    setBestStreak((current) => Math.max(current, outcome.nextStreak));

    if (!isCorrect && isFirstAttempt) {
      setMistakes((current) => current + 1);
    }

    updatePlayState({
      selected: directValue !== undefined ? directValue : playState.selected,
      submitted: true,
      correct: isCorrect,
      pointsDelta: outcome.pointsDelta,
    });

    const recordAnswer: SessionAnswer = {
      questionId: question.id,
      lessonId: question.lessonId,
      questionText: question.text,
      category: question.category,
      difficulty,
      answer: value,
      correctAnswer: formatReadableAnswer(question),
      isCorrect,
      firstAttempt: isFirstAttempt,
      points: outcome.pointsDelta,
      hintUsed: playState.hintUsed,
      hintType: playState.hintType,
    };

    setSessionAnswers((current) =>
      isFirstAttempt ? [...current, recordAnswer] : [...current.slice(0, -1), recordAnswer]
    );
  };

  const handleRetry = () => {
    if (!playState || playState.correct || !playState.firstAttempt) return;
    playClick();
    updatePlayState({
      submitted: false,
      firstAttempt: false,
      selected: '',
      selectedItems: [],
      matched: {},
      pointsDelta: 0,
    });
  };

  const finishSession = () => {
    playFinish();
    const total = sessionAnswers.length;
    const firstCorrect = sessionAnswers.filter((a) => a.firstAttempt && a.isCorrect).length;
    const report: SessionReport = {
      id: `session-${Date.now()}`,
      sessionTitle: config.lesson.sessionTitle,
      lessonIds: getActiveLessonIds(config, lessons),
      completedAt: new Date().toISOString(),
      difficulty,
      score,
      correctFirstAttempts: firstCorrect,
      totalQuestions: total,
      bestStreak,
      hintsUsed,
      answers: sessionAnswers,
    };

    const missedIds = new Set(
      sessionAnswers.filter((a) => !a.isCorrect).map((a) => a.questionId)
    );
    setMissedQuestions(playQuestions.filter((q) => missedIds.has(q.id)));

    setLastReport(report);
    setHistory((prev) => [report, ...prev].slice(0, 20));
    convexHandlersRef.current?.recordSession(report);

    const nextTotalQuestions = records.totalQuestions + total;
    const nextTotalFirstCorrect = records.totalFirstAttemptCorrect + firstCorrect;
    setRecords({
      bestScore: Math.max(records.bestScore, score),
      longestStreak: Math.max(records.longestStreak, bestStreak),
      totalQuestions: nextTotalQuestions,
      totalFirstAttemptCorrect: nextTotalFirstCorrect,
      firstAttemptAccuracy: nextTotalQuestions
        ? Math.round((nextTotalFirstCorrect / nextTotalQuestions) * 100)
        : 0,
      totalHints: records.totalHints + hintsUsed,
    });

    setStudentView('results');
  };

  const handleNext = () => {
    if (!playState) return;
    const activeList = isReviewMode ? missedQuestions : playQuestions;
    const nextIdx = playIndex + 1;
    if (nextIdx >= activeList.length) {
      if (isReviewMode) {
        playFinish();
        setIsReviewMode(false);
        setStudentView('results');
      } else {
        finishSession();
      }
      return;
    }
    setPlayIndex(nextIdx);
    setPlayState(createPlayState(activeList[nextIdx]));
  };

  if (studentView === 'play' && playState) {
    const activeList = isReviewMode ? missedQuestions : playQuestions;
    return (
      <>
        {bridge}
        <StudentPlay
          playState={playState}
          playIndex={playIndex}
          total={activeList.length}
          score={score}
          streak={streak}
          mistakes={mistakes}
          freeHintsRemaining={freeHintsRemaining}
          difficulty={difficulty}
          scoringConfig={config.scoring}
          isReviewMode={isReviewMode}
          update={updatePlayState}
          onHint={handleUseHint}
          onSubmit={handleSubmit}
          onRetry={handleRetry}
          onNext={handleNext}
          onExit={() => {
            if (isReviewMode) {
              setIsReviewMode(false);
              setStudentView('results');
            } else {
              setStudentView('setup');
            }
          }}
        />
      </>
    );
  }

  if (studentView === 'results' && lastReport) {
    return (
      <>
        {bridge}
        <StudentResults
          report={lastReport}
          missedCount={missedQuestions.length}
          onRetryMissed={startMissedReview}
          onPlayAgain={() => {
            setIsReviewMode(false);
            setStudentView('setup');
          }}
        />
      </>
    );
  }

  return (
    <>
      {bridge}
      <StudentSetup
        config={config}
        lessons={lessons}
        difficulty={difficulty}
        setDifficulty={setDifficulty}
        orderedCategories={orderedCategories}
        moveCategory={moveCategory}
        questionsPerCategory={questionsPerCategory}
        questions={questions}
        records={records}
        history={history}
        freeHintsRemaining={freeHintsRemaining}
        onStart={startSession}
      />
    </>
  );
}

export default App;
