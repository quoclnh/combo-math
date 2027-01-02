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
  // Textbook lessons ("Bài") from Sách giáo khoa Toán 5 — Kết nối tri thức
  lessons: defineTable({
    lessonId: v.string(),
    code: v.string(), // e.g. "Bài 41"
    title: v.string(), // e.g. "Tìm giá trị phần trăm của một số"
    volume: v.optional(v.number()), // 1 or 2 (Tập 1 / Tập 2)
    order: v.number(),
    description: v.optional(v.string()),
  })
    .index('by_lessonId', ['lessonId'])
    .index('by_order', ['order']),

  questions: defineTable({
    questionId: v.string(),
    lessonId: v.optional(v.string()), // References lessons.lessonId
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
    .index('by_order', ['order'])
    .index('by_lessonId_order', ['lessonId', 'order'])
    .index('by_lessonId_category_difficulty', ['lessonId', 'category', 'difficulty']),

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
      selectedLessonIds: v.optional(v.array(v.string())),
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
    lessonIds: v.optional(v.array(v.string())),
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
        lessonId: v.optional(v.string()),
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

  // ===== Kangaroo (Benjamin — Grade 5–6) =====
  kangarooExams: defineTable({
    examId: v.string(),
    title: v.string(),
    year: v.optional(v.number()),
    durationMinutes: v.number(),
    description: v.optional(v.string()),
    active: v.optional(v.boolean()),
  }).index('by_examId', ['examId']),

  kangarooQuestions: defineTable({
    questionId: v.string(),
    examId: v.string(),
    number: v.number(), // 1..30
    points: v.union(v.literal(3), v.literal(4), v.literal(5)),
    textVi: v.string(),
    textEn: v.optional(v.string()),
    image: v.optional(v.string()),
    options: v.array(v.string()), // 5 choices A..E
    optionImages: v.optional(v.array(v.string())), // optional image URL/data URI per choice A..E
    answer: v.union(
      v.literal('A'),
      v.literal('B'),
      v.literal('C'),
      v.literal('D'),
      v.literal('E')
    ),
  })
    .index('by_examId_number', ['examId', 'number'])
    .index('by_questionId', ['questionId']),

  kangarooAttempts: defineTable({
    attemptId: v.string(),
    examId: v.string(),
    examTitle: v.string(),
    completedAt: v.string(),
    durationSecondsUsed: v.number(),
    baseScore: v.number(),
    earnedPoints: v.number(),
    penaltyPoints: v.number(),
    finalScore: v.number(),
    maxScore: v.number(),
    correctCount: v.number(),
    wrongCount: v.number(),
    blankCount: v.number(),
    totalQuestions: v.number(),
    answers: v.array(
      v.object({
        questionId: v.string(),
        number: v.number(),
        points: v.union(v.literal(3), v.literal(4), v.literal(5)),
        selected: v.union(
          v.literal('A'),
          v.literal('B'),
          v.literal('C'),
          v.literal('D'),
          v.literal('E'),
          v.null()
        ),
        correct: v.union(
          v.literal('A'),
          v.literal('B'),
          v.literal('C'),
          v.literal('D'),
          v.literal('E')
        ),
        status: v.union(v.literal('correct'), v.literal('wrong'), v.literal('blank')),
        delta: v.number(),
      })
    ),
  }).index('by_completedAt', ['completedAt']),
});
