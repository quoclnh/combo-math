import { v } from 'convex/values';
import { mutation, query } from './_generated/server';
import { categoryValidator, difficultyValidator, pairValidator } from './schema';

const questionInputValidator = v.object({
  id: v.string(),
  lessonId: v.optional(v.string()),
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

function mapQuestionDoc(doc: {
  questionId: string;
  lessonId?: string;
  text: string;
  category: 'multiple-choice' | 'matching' | 'missing' | 'true-false' | 'sorting';
  difficulty: 'easy' | 'medium' | 'hard';
  answer: string;
  alternatives?: string[];
  options?: string[];
  pairs?: { left: string; right: string }[];
  image?: string;
  inLesson?: boolean;
}) {
  return {
    id: doc.questionId,
    lessonId: doc.lessonId,
    text: doc.text,
    category: doc.category,
    difficulty: doc.difficulty,
    answer: doc.answer,
    alternatives: doc.alternatives,
    options: doc.options,
    pairs: doc.pairs,
    image: doc.image,
    inLesson: doc.inLesson,
  };
}

export const list = query({
  args: {},
  handler: async (ctx) => {
    const docs = await ctx.db.query('questions').withIndex('by_order').collect();
    return docs.map(mapQuestionDoc);
  },
});

export const listByLesson = query({
  args: {
    lessonId: v.string(),
  },
  handler: async (ctx, args) => {
    const docs = await ctx.db
      .query('questions')
      .withIndex('by_lessonId_order', (q) => q.eq('lessonId', args.lessonId))
      .collect();
    return docs.map(mapQuestionDoc);
  },
});

export const replaceAll = mutation({
  args: {
    questions: v.array(questionInputValidator),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db.query('questions').collect();
    for (const doc of existing) {
      await ctx.db.delete('questions', doc._id);
    }

    for (let i = 0; i < args.questions.length; i += 1) {
      const q = args.questions[i];
      await ctx.db.insert('questions', {
        questionId: q.id,
        lessonId: q.lessonId,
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

export const backfillLessonIds = mutation({
  args: {
    mapping: v.array(
      v.object({
        id: v.string(),
        lessonId: v.string(),
      })
    ),
  },
  handler: async (ctx, args) => {
    let updated = 0;
    for (const item of args.mapping) {
      const doc = await ctx.db
        .query('questions')
        .withIndex('by_questionId', (q) => q.eq('questionId', item.id))
        .unique();
      if (doc && !doc.lessonId) {
        await ctx.db.patch('questions', doc._id, { lessonId: item.lessonId });
        updated += 1;
      }
    }
    return { updated };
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
        lessonId: q.lessonId,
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
