import { v } from 'convex/values';
import { mutation, query } from './_generated/server';
import { categoryValidator, difficultyValidator, hintTypeValidator } from './schema';

const DEFAULT_KEY = 'default';

export const getRecords = query({
  args: {},
  handler: async (ctx) => {
    const doc = await ctx.db
      .query('records')
      .withIndex('by_key', (q) => q.eq('key', DEFAULT_KEY))
      .unique();
    if (!doc) return null;
    return {
      bestScore: doc.bestScore,
      longestStreak: doc.longestStreak,
      totalQuestions: doc.totalQuestions,
      totalFirstAttemptCorrect: doc.totalFirstAttemptCorrect,
      firstAttemptAccuracy: doc.firstAttemptAccuracy,
      totalHints: doc.totalHints,
    };
  },
});

export const listHistory = query({
  args: {
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const limit = Math.min(Math.max(args.limit ?? 20, 1), 100);
    const docs = await ctx.db
      .query('sessions')
      .withIndex('by_completedAt')
      .order('desc')
      .take(limit);
    return docs.map((doc) => ({
      id: doc.sessionId,
      sessionTitle: doc.sessionTitle,
      lessonIds: doc.lessonIds,
      completedAt: doc.completedAt,
      difficulty: doc.difficulty,
      score: doc.score,
      correctFirstAttempts: doc.correctFirstAttempts,
      totalQuestions: doc.totalQuestions,
      bestStreak: doc.bestStreak,
      hintsUsed: doc.hintsUsed,
      answers: doc.answers,
    }));
  },
});

export const recordSession = mutation({
  args: {
    report: v.object({
      id: v.string(),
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
    }),
  },
  handler: async (ctx, args) => {
    const { report } = args;
    await ctx.db.insert('sessions', {
      sessionId: report.id,
      sessionTitle: report.sessionTitle,
      lessonIds: report.lessonIds,
      completedAt: report.completedAt,
      difficulty: report.difficulty,
      score: report.score,
      correctFirstAttempts: report.correctFirstAttempts,
      totalQuestions: report.totalQuestions,
      bestStreak: report.bestStreak,
      hintsUsed: report.hintsUsed,
      answers: report.answers,
    });

    const existing = await ctx.db
      .query('records')
      .withIndex('by_key', (q) => q.eq('key', DEFAULT_KEY))
      .unique();

    const prevBestScore = existing?.bestScore ?? 0;
    const prevLongestStreak = existing?.longestStreak ?? 0;
    const prevTotalQuestions = existing?.totalQuestions ?? 0;
    const prevTotalFirstCorrect = existing?.totalFirstAttemptCorrect ?? 0;
    const prevTotalHints = existing?.totalHints ?? 0;

    const totalQuestions = prevTotalQuestions + report.totalQuestions;
    const totalFirstAttemptCorrect = prevTotalFirstCorrect + report.correctFirstAttempts;
    const nextRecords = {
      bestScore: Math.max(prevBestScore, report.score),
      longestStreak: Math.max(prevLongestStreak, report.bestStreak),
      totalQuestions,
      totalFirstAttemptCorrect,
      firstAttemptAccuracy: totalQuestions
        ? Math.round((totalFirstAttemptCorrect / totalQuestions) * 100)
        : 0,
      totalHints: prevTotalHints + report.hintsUsed,
    };

    if (existing) {
      await ctx.db.patch('records', existing._id, nextRecords);
    } else {
      await ctx.db.insert('records', {
        key: DEFAULT_KEY,
        ...nextRecords,
      });
    }

    return nextRecords;
  },
});

export const getDailyHintLog = query({
  args: { date: v.string() },
  handler: async (ctx, args) => {
    const doc = await ctx.db
      .query('dailyHints')
      .withIndex('by_date', (q) => q.eq('date', args.date))
      .unique();
    return {
      date: args.date,
      used: doc?.used ?? 0,
    };
  },
});

export const saveDailyHintLog = mutation({
  args: {
    date: v.string(),
    used: v.number(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query('dailyHints')
      .withIndex('by_date', (q) => q.eq('date', args.date))
      .unique();
    if (existing) {
      await ctx.db.patch('dailyHints', existing._id, { used: args.used });
    } else {
      await ctx.db.insert('dailyHints', { date: args.date, used: args.used });
    }
    return { date: args.date, used: args.used };
  },
});
