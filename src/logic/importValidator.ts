import type { Category, Difficulty, Lesson, Question } from '../types';
import { CATEGORY_ORDER } from '../data/defaultQuestions';
import { validateQuestionAnswerOptions } from './scoring';

const VALID_CATEGORIES = new Set<string>(CATEGORY_ORDER);
const VALID_DIFFICULTIES = new Set<string>(['easy', 'medium', 'hard']);

export type ImportValidationResult =
  | {
      ok: true;
      lessons?: Lesson[];
      questions: Question[];
    }
  | {
      ok: false;
      error: string;
    };

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * Strictly validates an imported JSON payload (either `{ lessons?, questions }` or `Question[]`).
 * Catches structural errors, invalid categories/difficulties, duplicate IDs, missing lesson
 * references, invalid true-false/matching answers, and option-matching errors for MC/sorting.
 */
export function validateImportPayload(
  parsed: unknown,
  existingLessons: Lesson[]
): ImportValidationResult {
  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Dữ liệu JSON phải là một đối tượng hoặc mảng câu hỏi.' };
  }

  let rawLessons: unknown[] | undefined;
  let rawQuestions: unknown;

  if (Array.isArray(parsed)) {
    rawQuestions = parsed;
  } else {
    const obj = parsed as Record<string, unknown>;
    if (obj.lessons !== undefined) {
      if (!Array.isArray(obj.lessons)) {
        return { ok: false, error: 'Trường "lessons" phải là một mảng.' };
      }
      rawLessons = obj.lessons;
    }
    rawQuestions = obj.questions;
  }

  if (!Array.isArray(rawQuestions) || rawQuestions.length === 0) {
    return { ok: false, error: 'File JSON không chứa danh sách "questions" hợp lệ.' };
  }

  // Validate lessons if included
  let validatedLessons: Lesson[] | undefined;
  const lessonIds = new Set<string>(existingLessons.map((l) => l.id));

  if (rawLessons) {
    validatedLessons = [];
    const seenLessonIds = new Set<string>();

    for (let i = 0; i < rawLessons.length; i += 1) {
      const item = rawLessons[i];
      if (!item || typeof item !== 'object') {
        return { ok: false, error: `Bài học #${i + 1} không phải là đối tượng hợp lệ.` };
      }
      const l = item as Record<string, unknown>;
      if (!isNonEmptyString(l.id)) {
        return { ok: false, error: `Bài học #${i + 1} thiếu trường "id".` };
      }
      if (!isNonEmptyString(l.code)) {
        return { ok: false, error: `Bài học "${l.id}" thiếu trường "code" (vd: "Bài 41").` };
      }
      if (!isNonEmptyString(l.title)) {
        return { ok: false, error: `Bài học "${l.id}" thiếu trường "title".` };
      }
      const lessonId = l.id.trim();
      if (seenLessonIds.has(lessonId)) {
        return { ok: false, error: `Trùng mã Bài học id "${lessonId}".` };
      }
      seenLessonIds.add(lessonId);

      if (l.volume !== undefined && l.volume !== 1 && l.volume !== 2) {
        return {
          ok: false,
          error: `Bài học "${lessonId}" có "volume" không hợp lệ (chỉ chấp nhận 1 hoặc 2).`,
        };
      }
      if (l.order !== undefined && (typeof l.order !== 'number' || Number.isNaN(l.order))) {
        return { ok: false, error: `Bài học "${lessonId}" có "order" không phải là số.` };
      }

      validatedLessons.push({
        id: lessonId,
        code: l.code.trim(),
        title: l.title.trim(),
        volume: typeof l.volume === 'number' ? l.volume : undefined,
        order: typeof l.order === 'number' ? l.order : i + 1,
        description: isNonEmptyString(l.description) ? l.description.trim() : undefined,
      });
    }

    // Check question lessonId against imported lessons only when lessons are provided
    lessonIds.clear();
    validatedLessons.forEach((l) => lessonIds.add(l.id));
  }

  // Validate every question
  const validatedQuestions: Question[] = [];
  const seenQuestionIds = new Set<string>();

  for (let i = 0; i < rawQuestions.length; i += 1) {
    const label = `Câu hỏi #${i + 1}`;
    const item = rawQuestions[i];
    if (!item || typeof item !== 'object') {
      return { ok: false, error: `${label} không phải là đối tượng hợp lệ.` };
    }
    const q = item as Record<string, unknown>;

    if (!isNonEmptyString(q.text)) {
      return { ok: false, error: `${label} thiếu nội dung "text".` };
    }
    if (!isNonEmptyString(q.category) || !VALID_CATEGORIES.has(q.category)) {
      return {
        ok: false,
        error: `${label} ("${q.text}") có "category" không hợp lệ: "${String(q.category)}".`,
      };
    }
    if (!isNonEmptyString(q.difficulty) || !VALID_DIFFICULTIES.has(q.difficulty)) {
      return {
        ok: false,
        error: `${label} ("${q.text}") có "difficulty" không hợp lệ: "${String(q.difficulty)}".`,
      };
    }

    const id = isNonEmptyString(q.id) ? q.id.trim() : `q-${Date.now()}-${i}`;
    if (seenQuestionIds.has(id)) {
      return { ok: false, error: `Trùng mã câu hỏi id "${id}".` };
    }
    seenQuestionIds.add(id);

    const category = q.category as Category;
    const difficulty = q.difficulty as Difficulty;

    const lessonId = isNonEmptyString(q.lessonId) ? q.lessonId.trim() : undefined;
    if (lessonId && lessonIds.size > 0 && !lessonIds.has(lessonId)) {
      return {
        ok: false,
        error: `${label} ("${q.text}") tham chiếu "lessonId" không tồn tại: "${lessonId}".`,
      };
    }

    if (q.alternatives !== undefined && !Array.isArray(q.alternatives)) {
      return { ok: false, error: `${label}: "alternatives" phải là mảng chuỗi.` };
    }
    const alternatives = Array.isArray(q.alternatives)
      ? q.alternatives
          .map((alt) => (typeof alt === 'string' ? alt.trim() : ''))
          .filter(Boolean)
      : undefined;

    if (q.options !== undefined && !Array.isArray(q.options)) {
      return { ok: false, error: `${label}: "options" phải là mảng chuỗi.` };
    }
    const options = Array.isArray(q.options)
      ? q.options
          .map((opt) => (typeof opt === 'string' ? opt.trim() : ''))
          .filter(Boolean)
      : undefined;

    let pairs: { left: string; right: string }[] | undefined;
    if (category === 'matching') {
      if (!Array.isArray(q.pairs) || q.pairs.length < 2) {
        return { ok: false, error: `${label} (Nối cặp) cần ít nhất 2 cặp "pairs" hợp lệ.` };
      }
      pairs = [];
      for (const p of q.pairs) {
        if (!p || typeof p !== 'object') {
          return { ok: false, error: `${label}: mỗi phần tử trong "pairs" phải là đối tượng { left, right }.` };
        }
        const pairObj = p as Record<string, unknown>;
        if (!isNonEmptyString(pairObj.left) || !isNonEmptyString(pairObj.right)) {
          return { ok: false, error: `${label}: mỗi cặp nối phải có đủ "left" và "right".` };
        }
        pairs.push({ left: pairObj.left.trim(), right: pairObj.right.trim() });
      }
    }

    const answer =
      category === 'matching' && pairs
        ? pairs.map((p) => `${p.left}=${p.right}`).join('|')
        : isNonEmptyString(q.answer)
        ? q.answer.trim()
        : '';

    if (!answer) {
      return { ok: false, error: `${label} ("${q.text}") thiếu đáp án "answer".` };
    }

    if (category === 'true-false' && answer !== 'Đúng' && answer !== 'Sai') {
      return {
        ok: false,
        error: `${label} (Đúng hay sai) phải có "answer" là "Đúng" hoặc "Sai".`,
      };
    }

    const normalizedQuestion: Question = {
      id,
      lessonId,
      text: q.text.trim(),
      category,
      difficulty,
      answer,
      alternatives: alternatives?.length ? alternatives : undefined,
      options:
        category === 'true-false'
          ? ['Đúng', 'Sai']
          : category === 'multiple-choice' || category === 'sorting'
          ? options
          : undefined,
      pairs,
      image: isNonEmptyString(q.image) ? q.image.trim() : undefined,
      inLesson: typeof q.inLesson === 'boolean' ? q.inLesson : true,
    };

    // Validate option matching for multiple-choice and sorting (including alternatives)
    const optionErr = validateQuestionAnswerOptions(normalizedQuestion);
    if (optionErr) {
      return { ok: false, error: `${label} ("${q.text}"): ${optionErr}` };
    }

    validatedQuestions.push(normalizedQuestion);
  }

  return {
    ok: true,
    lessons: validatedLessons,
    questions: validatedQuestions,
  };
}
