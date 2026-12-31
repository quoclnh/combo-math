import { v } from 'convex/values';
import { mutation, query } from './_generated/server';

const DEFAULT_KEY = 'default';

const configValidator = v.object({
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
});

export const get = query({
  args: {},
  handler: async (ctx) => {
    const doc = await ctx.db
      .query('appConfig')
      .withIndex('by_key', (q) => q.eq('key', DEFAULT_KEY))
      .unique();
    if (!doc) return null;
    return {
      scoring: doc.scoring,
      lesson: doc.lesson,
    };
  },
});

export const save = mutation({
  args: {
    config: configValidator,
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query('appConfig')
      .withIndex('by_key', (q) => q.eq('key', DEFAULT_KEY))
      .unique();
    if (existing) {
      await ctx.db.patch('appConfig', existing._id, {
        scoring: args.config.scoring,
        lesson: args.config.lesson,
      });
      return existing._id;
    }
    return await ctx.db.insert('appConfig', {
      key: DEFAULT_KEY,
      scoring: args.config.scoring,
      lesson: args.config.lesson,
    });
  },
});
