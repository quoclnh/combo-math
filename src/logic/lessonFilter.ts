import type { AppConfig, Lesson, Question } from '../types';

export function getActiveLessonIds(config: AppConfig, lessons: Lesson[]): string[] {
  const configured = config.lesson.selectedLessonIds;
  if (configured && configured.length > 0) {
    const validSet = new Set(lessons.map((l) => l.id));
    const filtered = configured.filter((id) => validSet.has(id));
    if (filtered.length > 0) return filtered;
  }
  return lessons.map((l) => l.id);
}

export function getActiveLessons(config: AppConfig, lessons: Lesson[]): Lesson[] {
  const activeSet = new Set(getActiveLessonIds(config, lessons));
  return [...lessons]
    .filter((l) => activeSet.has(l.id))
    .sort((a, b) => a.order - b.order);
}

export function filterQuestionsForSession(
  questions: Question[],
  config: AppConfig,
  lessons: Lesson[]
): Question[] {
  const selectedIds = config.lesson.selectedLessonIds;
  const hasExplicitSelection = Array.isArray(selectedIds) && selectedIds.length > 0;
  const activeSet = new Set(hasExplicitSelection ? selectedIds : lessons.map((l) => l.id));

  return questions.filter((q) => {
    if (config.lesson.onlyLessonQuestions && q.inLesson === false) return false;
    if (hasExplicitSelection) {
      return Boolean(q.lessonId && activeSet.has(q.lessonId));
    }
    // If no explicit selection exists yet, include all questions (legacy docs included)
    return true;
  });
}
