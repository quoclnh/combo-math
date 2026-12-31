import { v } from 'convex/values';
import { mutation, query } from './_generated/server';

const lessonInputValidator = v.object({
  id: v.string(),
  code: v.string(),
  title: v.string(),
  volume: v.optional(v.number()),
  order: v.number(),
  description: v.optional(v.string()),
});

export const list = query({
  args: {},
  handler: async (ctx) => {
    const docs = await ctx.db.query('lessons').withIndex('by_order').collect();
    return docs.map((doc) => ({
      id: doc.lessonId,
      code: doc.code,
      title: doc.title,
      volume: doc.volume,
      order: doc.order,
      description: doc.description,
    }));
  },
});

export const upsert = mutation({
  args: {
    lesson: lessonInputValidator,
  },
  handler: async (ctx, args) => {
    const { lesson } = args;
    const existing = await ctx.db
      .query('lessons')
      .withIndex('by_lessonId', (q) => q.eq('lessonId', lesson.id))
      .unique();

    if (existing) {
      await ctx.db.patch('lessons', existing._id, {
        code: lesson.code,
        title: lesson.title,
        volume: lesson.volume,
        order: lesson.order,
        description: lesson.description,
      });
      return existing._id;
    }

    return await ctx.db.insert('lessons', {
      lessonId: lesson.id,
      code: lesson.code,
      title: lesson.title,
      volume: lesson.volume,
      order: lesson.order,
      description: lesson.description,
    });
  },
});

export const remove = mutation({
  args: {
    lessonId: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query('lessons')
      .withIndex('by_lessonId', (q) => q.eq('lessonId', args.lessonId))
      .unique();
    if (!existing) return { deleted: false, deletedQuestions: 0 };

    // Cascade delete all questions linked to this lesson
    const linkedQuestions = await ctx.db
      .query('questions')
      .withIndex('by_lessonId_order', (q) => q.eq('lessonId', args.lessonId))
      .collect();
    for (const question of linkedQuestions) {
      await ctx.db.delete('questions', question._id);
    }

    await ctx.db.delete('lessons', existing._id);
    return { deleted: true, deletedQuestions: linkedQuestions.length };
  },
});

export const replaceAll = mutation({
  args: {
    lessons: v.array(lessonInputValidator),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db.query('lessons').collect();
    for (const doc of existing) {
      await ctx.db.delete('lessons', doc._id);
    }

    for (let i = 0; i < args.lessons.length; i += 1) {
      const lesson = args.lessons[i];
      await ctx.db.insert('lessons', {
        lessonId: lesson.id,
        code: lesson.code,
        title: lesson.title,
        volume: lesson.volume,
        order: lesson.order ?? i,
        description: lesson.description,
      });
    }
    return { count: args.lessons.length };
  },
});

export const seedIfEmpty = mutation({
  args: {
    lessons: v.array(lessonInputValidator),
  },
  handler: async (ctx, args) => {
    const first = await ctx.db.query('lessons').first();
    if (first) return { seeded: false };

    for (let i = 0; i < args.lessons.length; i += 1) {
      const lesson = args.lessons[i];
      await ctx.db.insert('lessons', {
        lessonId: lesson.id,
        code: lesson.code,
        title: lesson.title,
        volume: lesson.volume,
        order: lesson.order ?? i,
        description: lesson.description,
      });
    }
    return { seeded: true, count: args.lessons.length };
  },
});
