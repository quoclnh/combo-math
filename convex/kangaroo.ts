import { v } from 'convex/values';
import { mutation, query } from './_generated/server';

const choiceValidator = v.union(
  v.literal('A'),
  v.literal('B'),
  v.literal('C'),
  v.literal('D'),
  v.literal('E')
);

const pointTierValidator = v.union(v.literal(3), v.literal(4), v.literal(5));

export const listExams = query({
  args: {},
  handler: async (ctx) => {
    const docs = await ctx.db.query('kangarooExams').collect();
    return docs.map((doc) => ({
      id: doc.examId,
      title: doc.title,
      year: doc.year,
      durationMinutes: doc.durationMinutes,
      description: doc.description,
      active: doc.active ?? true,
    }));
  },
});

export const saveExam = mutation({
  args: {
    exam: v.object({
      id: v.string(),
      title: v.string(),
      year: v.optional(v.number()),
      durationMinutes: v.number(),
      description: v.optional(v.string()),
      active: v.optional(v.boolean()),
    }),
  },
  handler: async (ctx, args) => {
    const { exam } = args;
    const existing = await ctx.db
      .query('kangarooExams')
      .withIndex('by_examId', (q) => q.eq('examId', exam.id))
      .unique();

    if (existing) {
      await ctx.db.patch('kangarooExams', existing._id, {
        title: exam.title,
        year: exam.year,
        durationMinutes: exam.durationMinutes,
        description: exam.description,
        active: exam.active ?? true,
      });
      return existing._id;
    }

    return await ctx.db.insert('kangarooExams', {
      examId: exam.id,
      title: exam.title,
      year: exam.year,
      durationMinutes: exam.durationMinutes,
      description: exam.description,
      active: exam.active ?? true,
    });
  },
});

export const deleteExam = mutation({
  args: { examId: v.string() },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query('kangarooExams')
      .withIndex('by_examId', (q) => q.eq('examId', args.examId))
      .unique();
    if (!existing) return { deleted: false, deletedQuestions: 0 };

    // Cascade delete all questions in this Kangaroo exam
    const questions = await ctx.db
      .query('kangarooQuestions')
      .withIndex('by_examId_number', (q) => q.eq('examId', args.examId))
      .collect();
    for (const q of questions) {
      await ctx.db.delete('kangarooQuestions', q._id);
    }

    await ctx.db.delete('kangarooExams', existing._id);
    return { deleted: true, deletedQuestions: questions.length };
  },
});

export const listQuestions = query({
  args: { examId: v.string() },
  handler: async (ctx, args) => {
    const docs = await ctx.db
      .query('kangarooQuestions')
      .withIndex('by_examId_number', (q) => q.eq('examId', args.examId))
      .collect();
    return docs.map((doc) => ({
      id: doc.questionId,
      examId: doc.examId,
      number: doc.number,
      points: doc.points,
      textVi: doc.textVi,
      textEn: doc.textEn,
      image: doc.image,
      options: [
        doc.options[0] ?? '',
        doc.options[1] ?? '',
        doc.options[2] ?? '',
        doc.options[3] ?? '',
        doc.options[4] ?? '',
      ] as [string, string, string, string, string],
      optionImages: doc.optionImages
        ? ([
            doc.optionImages[0] ?? '',
            doc.optionImages[1] ?? '',
            doc.optionImages[2] ?? '',
            doc.optionImages[3] ?? '',
            doc.optionImages[4] ?? '',
          ] as [string, string, string, string, string])
        : undefined,
      answer: doc.answer,
    }));
  },
});

export const upsertQuestion = mutation({
  args: {
    question: v.object({
      id: v.string(),
      examId: v.string(),
      number: v.number(),
      points: pointTierValidator,
      textVi: v.string(),
      textEn: v.optional(v.string()),
      image: v.optional(v.string()),
      options: v.array(v.string()),
      optionImages: v.optional(v.array(v.string())),
      answer: choiceValidator,
    }),
  },
  handler: async (ctx, args) => {
    const { question } = args;
    const existing = await ctx.db
      .query('kangarooQuestions')
      .withIndex('by_questionId', (q) => q.eq('questionId', question.id))
      .unique();

    const cleanedOptionImages = question.optionImages?.some((img) => Boolean(img))
      ? question.optionImages.slice(0, 5)
      : undefined;

    if (existing) {
      await ctx.db.patch('kangarooQuestions', existing._id, {
        examId: question.examId,
        number: question.number,
        points: question.points,
        textVi: question.textVi,
        textEn: question.textEn,
        image: question.image,
        options: question.options.slice(0, 5),
        optionImages: cleanedOptionImages,
        answer: question.answer,
      });
      return existing._id;
    }

    return await ctx.db.insert('kangarooQuestions', {
      questionId: question.id,
      examId: question.examId,
      number: question.number,
      points: question.points,
      textVi: question.textVi,
      textEn: question.textEn,
      image: question.image,
      options: question.options.slice(0, 5),
      optionImages: cleanedOptionImages,
      answer: question.answer,
    });
  },
});

export const deleteQuestion = mutation({
  args: { questionId: v.string() },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query('kangarooQuestions')
      .withIndex('by_questionId', (q) => q.eq('questionId', args.questionId))
      .unique();
    if (!existing) return { deleted: false };
    await ctx.db.delete('kangarooQuestions', existing._id);
    return { deleted: true };
  },
});

export const replaceExamQuestions = mutation({
  args: {
    examId: v.string(),
    questions: v.array(
      v.object({
        id: v.string(),
        examId: v.string(),
        number: v.number(),
        points: pointTierValidator,
        textVi: v.string(),
        textEn: v.optional(v.string()),
        image: v.optional(v.string()),
        options: v.array(v.string()),
        optionImages: v.optional(v.array(v.string())),
        answer: choiceValidator,
      })
    ),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query('kangarooQuestions')
      .withIndex('by_examId_number', (q) => q.eq('examId', args.examId))
      .collect();
    for (const doc of existing) {
      await ctx.db.delete('kangarooQuestions', doc._id);
    }
    for (const q of args.questions) {
      await ctx.db.insert('kangarooQuestions', {
        questionId: q.id,
        examId: args.examId,
        number: q.number,
        points: q.points,
        textVi: q.textVi,
        textEn: q.textEn,
        image: q.image,
        options: q.options.slice(0, 5),
        optionImages: q.optionImages?.some((img) => Boolean(img))
          ? q.optionImages.slice(0, 5)
          : undefined,
        answer: q.answer,
      });
    }
    return { count: args.questions.length };
  },
});

export const listAttempts = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const limit = Math.min(Math.max(args.limit ?? 20, 1), 100);
    const docs = await ctx.db
      .query('kangarooAttempts')
      .withIndex('by_completedAt')
      .order('desc')
      .take(limit);
    return docs.map((doc) => ({
      id: doc.attemptId,
      examId: doc.examId,
      examTitle: doc.examTitle,
      completedAt: doc.completedAt,
      durationSecondsUsed: doc.durationSecondsUsed,
      baseScore: doc.baseScore,
      earnedPoints: doc.earnedPoints,
      penaltyPoints: doc.penaltyPoints,
      finalScore: doc.finalScore,
      maxScore: doc.maxScore,
      correctCount: doc.correctCount,
      wrongCount: doc.wrongCount,
      blankCount: doc.blankCount,
      totalQuestions: doc.totalQuestions,
      answers: doc.answers,
    }));
  },
});

export const recordAttempt = mutation({
  args: {
    attempt: v.object({
      id: v.string(),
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
          points: pointTierValidator,
          selected: v.union(choiceValidator, v.null()),
          correct: choiceValidator,
          status: v.union(v.literal('correct'), v.literal('wrong'), v.literal('blank')),
          delta: v.number(),
        })
      ),
    }),
  },
  handler: async (ctx, args) => {
    const { attempt } = args;
    return await ctx.db.insert('kangarooAttempts', {
      attemptId: attempt.id,
      examId: attempt.examId,
      examTitle: attempt.examTitle,
      completedAt: attempt.completedAt,
      durationSecondsUsed: attempt.durationSecondsUsed,
      baseScore: attempt.baseScore,
      earnedPoints: attempt.earnedPoints,
      penaltyPoints: attempt.penaltyPoints,
      finalScore: attempt.finalScore,
      maxScore: attempt.maxScore,
      correctCount: attempt.correctCount,
      wrongCount: attempt.wrongCount,
      blankCount: attempt.blankCount,
      totalQuestions: attempt.totalQuestions,
      answers: attempt.answers,
    });
  },
});
