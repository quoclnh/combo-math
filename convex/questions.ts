import { v } from 'convex/values';
import { mutation, query } from './_generated/server';
import { categoryValidator, difficultyValidator, pairValidator } from './schema';

const questionInputValidator = v.object({
  id: v.string(),
  text: v.string(),
  category: categoryValidator,
  difficulty: difficultyValidator,
  answer: v.string(),
  alternatives: v.optional(v.array(v.string())),
  options: v.optional(v.array(v.string())),
  pairs: v.optional(v.array(pairValidator)),
  image: v.optional(v.string()),
  inLesson: v.optional(v.boolean()),
});

export const list = query({
  args: {},
  handler: async (ctx) => {
    const docs = await ctx.db.query('questions').withIndex('by_order').collect();
    return docs.map((doc) => ({
      id: doc.questionId,
      text: doc.text,
      category: doc.category,
      difficulty: doc.difficulty,
      answer: doc.answer,
      alternatives: doc.alternatives,
      options: doc.options,
      pairs: doc.pairs,
      image: doc.image,
      inLesson: doc.inLesson,
    }));
  },
});

export const replaceAll = mutation({
  args: {
    questions: v.array(questionInputValidator),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db.query('questions').collect();
    for (const doc of existing) {
      await ctx.db.delete(doc._id);
    }

    for (let i = 0; i < args.questions.length; i += 1) {
      const q = args.questions[i];
      await ctx.db.insert('questions', {
        questionId: q.id,
        text: q.text,
        category: q.category,
        difficulty: q.difficulty,
        answer: q.answer,
        alternatives: q.alternatives,
        options: q.options,
        pairs: q.pairs,
        image: q.image,
        inLesson: q.inLesson,
        order: i,
      });
    }
    return { count: args.questions.length };
  },
});

export const seedIfEmpty = mutation({
  args: {
    questions: v.array(questionInputValidator),
  },
  handler: async (ctx, args) => {
    const first = await ctx.db.query('questions').first();
    if (first) return { seeded: false };

    for (let i = 0; i < args.questions.length; i += 1) {
      const q = args.questions[i];
      await ctx.db.insert('questions', {
        questionId: q.id,
        text: q.text,
        category: q.category,
        difficulty: q.difficulty,
        answer: q.answer,
        alternatives: q.alternatives,
        options: q.options,
        pairs: q.pairs,
        image: q.image,
        inLesson: q.inLesson,
        order: i,
      });
    }
    return { seeded: true, count: args.questions.length };
  },
});
