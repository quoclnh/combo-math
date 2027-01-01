import type {
  IkmcAnswerEntry,
  IkmcAttempt,
  IkmcChoice,
  IkmcPointTier,
  IkmcQuestion,
} from '../types';

export const IKMC_CHOICES: IkmcChoice[] = ['A', 'B', 'C', 'D', 'E'];

export const IKMC_BASE_SCORE = 30;
export const IKMC_MAX_SCORE = 150;
export const IKMC_DEFAULT_DURATION_MINUTES = 75;

export function getIkmcPointsForNumber(questionNumber: number): IkmcPointTier {
  if (questionNumber <= 10) return 3;
  if (questionNumber <= 20) return 4;
  return 5;
}

export function getIkmcPenalty(points: IkmcPointTier): number {
  return points / 4; // 3 -> 0.75, 4 -> 1, 5 -> 1.25
}

export function formatIkmcScore(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(2).replace(/0$/, '').replace('.', ',');
}

export function gradeIkmcExam(params: {
  examId: string;
  examTitle: string;
  questions: IkmcQuestion[];
  selections: Record<string, IkmcChoice | undefined>;
  durationSecondsUsed: number;
}): IkmcAttempt {
  const { examId, examTitle, questions, selections, durationSecondsUsed } = params;
  const sorted = [...questions].sort((a, b) => a.number - b.number);

  let earnedPoints = 0;
  let penaltyPoints = 0;
  let correctCount = 0;
  let wrongCount = 0;
  let blankCount = 0;

  const answers: IkmcAnswerEntry[] = sorted.map((q) => {
    const selected = selections[q.id] ?? null;
    if (!selected) {
      blankCount += 1;
      return {
        questionId: q.id,
        number: q.number,
        points: q.points,
        selected: null,
        correct: q.answer,
        status: 'blank',
        delta: 0,
      };
    }

    if (selected === q.answer) {
      correctCount += 1;
      earnedPoints += q.points;
      return {
        questionId: q.id,
        number: q.number,
        points: q.points,
        selected,
        correct: q.answer,
        status: 'correct',
        delta: q.points,
      };
    }

    const penalty = getIkmcPenalty(q.points);
    wrongCount += 1;
    penaltyPoints += penalty;
    return {
      questionId: q.id,
      number: q.number,
      points: q.points,
      selected,
      correct: q.answer,
      status: 'wrong',
      delta: -penalty,
    };
  });

  const finalScore = Math.max(0, Math.round((IKMC_BASE_SCORE + earnedPoints - penaltyPoints) * 100) / 100);

  return {
    id: `ikmc-${Date.now()}`,
    examId,
    examTitle,
    completedAt: new Date().toISOString(),
    durationSecondsUsed,
    baseScore: IKMC_BASE_SCORE,
    earnedPoints: Math.round(earnedPoints * 100) / 100,
    penaltyPoints: Math.round(penaltyPoints * 100) / 100,
    finalScore,
    maxScore: IKMC_MAX_SCORE,
    correctCount,
    wrongCount,
    blankCount,
    totalQuestions: sorted.length,
    answers,
  };
}
