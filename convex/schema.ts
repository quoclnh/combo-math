import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

export const categoryValidator = v.union(
  v.literal('multiple-choice'),
  v.literal('matching'),
  v.literal('missing'),
  v.literal('true-false'),
  v.literal('sorting')
);

export const difficultyValidator = v.union(
  v.literal('easy'),
  v.literal('medium'),
  v.literal('hard')
);

export const pairValidator = v.object({
  left: v.string(),
  right: v.string(),
});

export const hintTypeValidator = v.union(
  v.literal('none'),
  v.literal('free'),
  v.literal('paid')
);

export default defineSchema({
  questions: defineTable({
    questionId: v.string(),
    text: v.string(),
    category: categoryValidator,
    difficulty: difficultyValidator,
    answer: v.string(),
    alternatives: v.optional(v.array(v.string())),
    options: v.optional(v.array(v.string())),
    pairs: v.optional(v.array(pairValidator)),
    image: v.optional(v.string()),
    inLesson: v.optional(v.boolean()),
    order: v.number(),
  })
    .index('by_questionId', ['questionId'])
    .index('by_order', ['order']),

  appConfig: defineTable({
    key: v.string(),
    scoring: v.object({
      basePoints: v.number(),
      difficultyMultipliers: v.object({
        easy: v.number(),
        medium: v.number(),
        hard: v.number(),
      }),
      streakTiers: v.array(
        v.object({
          minStreak: v.number(),
          multiplier: v.number(),
        })
      ),
      freeDailyHints: v.number(),
      extraHintPenalty: v.number(),
    }),
    lesson: v.object({
      sessionTitle: v.string(),
      questionsPerCategory: v.number(),
      onlyLessonQuestions: v.boolean(),
    }),
  }).index('by_key', ['key']),

  records: defineTable({
    key: v.string(),
    bestScore: v.number(),
    longestStreak: v.number(),
    totalQuestions: v.number(),
    totalFirstAttemptCorrect: v.number(),
    firstAttemptAccuracy: v.number(),
    totalHints: v.number(),
  }).index('by_key', ['key']),

  sessions: defineTable({
    sessionId: v.string(),
    sessionTitle: v.string(),
    completedAt: v.string(),
    difficulty: difficultyValidator,
    score: v.number(),
    correctFirstAttempts: v.number(),
    totalQuestions: v.number(),
    bestStreak: v.number(),
    hintsUsed: v.number(),
    answers: v.array(
      v.object({
        questionId: v.string(),
        questionText: v.string(),
        category: categoryValidator,
        difficulty: difficultyValidator,
        answer: v.string(),
        correctAnswer: v.string(),
        isCorrect: v.boolean(),
        firstAttempt: v.boolean(),
        points: v.number(),
        hintUsed: v.boolean(),
        hintType: hintTypeValidator,
      })
    ),
  }).index('by_completedAt', ['completedAt']),

  dailyHints: defineTable({
    date: v.string(),
    used: v.number(),
  }).index('by_date', ['date']),
});
