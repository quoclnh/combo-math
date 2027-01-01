import { useRef, useState } from 'react';
import { useQuery } from 'convex/react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Copy,
  Download,
  Edit3,
  Image as ImageIcon,
  Minus,
  Plus,
  RotateCcw,
  Save,
  Search,
  Settings,
  Trash2,
  Upload,
} from 'lucide-react';
import type { AppConfig, Category, Difficulty, Lesson, Question } from '../types';
import {
  CATEGORY_ORDER,
  categoryLabels,
  defaultConfig,
  difficultyLabels,
  emptyLesson,
  emptyQuestion,
  formatLessonLabel,
} from '../data/defaultQuestions';
import { validateQuestionAnswerOptions } from '../logic/scoring';
import { validateImportPayload } from '../logic/importValidator';
import { convexApi } from '../logic/convexApi';
import { KangarooAdmin } from './KangarooAdmin';

type TeacherAdminProps = {
  lessons: Lesson[];
  setLessons: React.Dispatch<React.SetStateAction<Lesson[]>>;
  questions: Question[];
  setQuestions: React.Dispatch<React.SetStateAction<Question[]>>;
  config: AppConfig;
  setConfig: React.Dispatch<React.SetStateAction<AppConfig>>;
};

type AdminTab = 'bank' | 'lessons' | 'kangaroo' | 'settings';

export function TeacherAdmin({
  lessons,
  setLessons,
  questions,
  setQuestions,
  config,
  setConfig,
}: TeacherAdminProps) {
  const [tab, setTab] = useState<AdminTab>('bank');
  const [editing, setEditing] = useState<Question | null>(null);
  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);
  const [search, setSearch] = useState('');
  const [filterLesson, setFilterLesson] = useState<string>('all');
  const [filterCategory, setFilterCategory] = useState<Category | 'all'>('all');
  const [filterDifficulty, setFilterDifficulty] = useState<Difficulty | 'all'>('all');
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const kangarooExams = useQuery(convexApi.kangaroo.listExams, {}) ?? [];
  const fileInputRef = useRef<HTMLInputElement>(null);

  const sortedLessons = [...lessons].sort((a, b) => a.order - b.order);
  const selectedLessonIds = config.lesson.selectedLessonIds?.length
    ? config.lesson.selectedLessonIds
    : lessons.map((l) => l.id);
  const activeLessonSet = new Set(selectedLessonIds);

  const showNotice = (type: 'ok' | 'err', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => setNotice(null), 4000);
  };

  const toggleActiveLesson = (lessonId: string) => {
    setConfig((prev) => {
      const current = prev.lesson.selectedLessonIds?.length
        ? prev.lesson.selectedLessonIds
        : lessons.map((l) => l.id);
      const exists = current.includes(lessonId);
      const next = exists ? current.filter((id) => id !== lessonId) : [...current, lessonId];
      if (next.length === 0) {
        showNotice('err', 'Cần chọn ít nhất 1 bài học cho buổi luyện tập.');
        return prev;
      }
      return {
        ...prev,
        lesson: { ...prev.lesson, selectedLessonIds: next },
      };
    });
  };

  const filteredQuestions = questions.filter((q) => {
    if (filterLesson === '__none__' && q.lessonId) return false;
    if (filterLesson !== 'all' && filterLesson !== '__none__' && q.lessonId !== filterLesson) {
      return false;
    }
    if (filterCategory !== 'all' && q.category !== filterCategory) return false;
    if (filterDifficulty !== 'all' && q.difficulty !== filterDifficulty) return false;
    if (search.trim()) {
      const hay = `${q.text} ${q.answer} ${categoryLabels[q.category]}`.toLocaleLowerCase('vi-VN');
      if (!hay.includes(search.trim().toLocaleLowerCase('vi-VN'))) return false;
    }
    return true;
  });

  const handleSaveLesson = (draft: Lesson) => {
    const code = draft.code.trim();
    const title = draft.title.trim();
    if (!code || !title) return;
    const slug = code
      .toLocaleLowerCase('vi-VN')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const id = draft.id || `${slug || 'bai'}-${Date.now().toString(36).slice(-4)}`;
    const clean: Lesson = {
      id,
      code,
      title,
      volume: draft.volume || 1,
      order: Number(draft.order) || lessons.length + 1,
      description: draft.description?.trim() || undefined,
    };

    setLessons((current) =>
      draft.id ? current.map((l) => (l.id === clean.id ? clean : l)) : [...current, clean]
    );
    setEditingLesson(null);
    showNotice('ok', draft.id ? 'Đã cập nhật bài học.' : 'Đã thêm bài học mới.');
  };

  const handleDeleteLesson = (lessonId: string) => {
    const lesson = lessons.find((l) => l.id === lessonId);
    const linkedCount = questions.filter((q) => q.lessonId === lessonId).length;
    const message =
      linkedCount > 0
        ? `Xóa "${lesson ? formatLessonLabel(lesson) : 'bài học này'}" và toàn bộ ${linkedCount} câu hỏi thuộc bài?`
        : `Xóa "${lesson ? formatLessonLabel(lesson) : 'bài học này'}"?`;
    if (!window.confirm(message)) return;

    setLessons((current) => current.filter((l) => l.id !== lessonId));
    setQuestions((current) => current.filter((q) => q.lessonId !== lessonId));
    setConfig((prev) => {
      if (!prev.lesson.selectedLessonIds) return prev;
      return {
        ...prev,
        lesson: {
          ...prev.lesson,
          selectedLessonIds: prev.lesson.selectedLessonIds.filter((id) => id !== lessonId),
        },
      };
    });
    showNotice(
      'ok',
      linkedCount > 0
        ? `Đã xóa bài học và ${linkedCount} câu hỏi liên quan.`
        : 'Đã xóa bài học.'
    );
  };

  const handleSaveQuestion = (draft: Question) => {
    const cleanedOptions = draft.options?.map((o) => o.trim()).filter(Boolean);
    const cleanedPairs = draft.pairs?.filter((p) => p.left.trim() && p.right.trim());
    const cleanedAlternatives = draft.alternatives?.map((a) => a.trim()).filter(Boolean);

    let computedAnswer = draft.answer.trim();
    if (draft.category === 'matching' && cleanedPairs?.length) {
      computedAnswer = cleanedPairs.map((p) => `${p.left.trim()}=${p.right.trim()}`).join('|');
    }

    const clean: Question = {
      ...draft,
      id: draft.id || `q-${Date.now()}`,
      text: draft.text.trim(),
      answer: computedAnswer,
      options:
        draft.category === 'true-false'
          ? ['Đúng', 'Sai']
          : draft.category === 'multiple-choice' || draft.category === 'sorting'
          ? cleanedOptions
          : undefined,
      pairs: draft.category === 'matching' ? cleanedPairs : undefined,
      alternatives: cleanedAlternatives?.length ? cleanedAlternatives : undefined,
      image: draft.image?.trim() || undefined,
      inLesson: draft.inLesson !== false,
    };

    setQuestions((current) =>
      draft.id ? current.map((q) => (q.id === clean.id ? clean : q)) : [...current, clean]
    );
    setEditing(null);
    showNotice('ok', draft.id ? 'Đã cập nhật câu hỏi.' : 'Đã thêm câu hỏi mới.');
  };

  const handleEdit = (q: Question) => {
    setEditing({
      ...q,
      options: q.options?.length ? [...q.options] : ['', '', '', ''],
      alternatives: q.alternatives ? [...q.alternatives] : [],
      pairs: q.pairs?.length
        ? q.pairs.map((p) => ({ ...p }))
        : [
            { left: '', right: '' },
            { left: '', right: '' },
          ],
      image: q.image || '',
      inLesson: q.inLesson !== false,
    });
  };

  const handleDuplicate = (q: Question) => {
    setEditing({
      ...q,
      id: '',
      text: `${q.text} (bản sao)`,
      options: q.options ? [...q.options] : ['', '', '', ''],
      alternatives: q.alternatives ? [...q.alternatives] : [],
      pairs: q.pairs ? q.pairs.map((p) => ({ ...p })) : [],
    });
  };

  const handleDelete = (id: string) => {
    setQuestions((current) => current.filter((q) => q.id !== id));
    showNotice('ok', 'Đã xóa câu hỏi.');
  };

  const toggleLesson = (id: string) => {
    setQuestions((current) =>
      current.map((q) => (q.id === id ? { ...q, inLesson: q.inLesson === false } : q))
    );
  };

  const handleExport = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      lessons,
      questions,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'math-quest-bank.json';
    link.click();
    URL.revokeObjectURL(url);
    showNotice('ok', 'Đã xuất danh sách Bài học và câu hỏi ra file JSON.');
  };

  const handleImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed: unknown = JSON.parse(String(reader.result));
        const result = validateImportPayload(parsed, lessons);
        if (!result.ok) {
          showNotice('err', result.error);
          return;
        }
        if (result.lessons && result.lessons.length > 0) {
          setLessons(result.lessons);
        }
        setQuestions(result.questions);
        showNotice(
          'ok',
          result.lessons
            ? `Đã nhập hợp lệ ${result.lessons.length} bài học và ${result.questions.length} câu hỏi.`
            : `Đã nhập hợp lệ ${result.questions.length} câu hỏi.`
        );
      } catch {
        showNotice('err', 'Không thể đọc file JSON. Vui lòng kiểm tra cú pháp JSON.');
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  const lessonCount = questions.filter((q) => q.inLesson !== false).length;

  // Group filtered questions by textbook lesson ("Bài")
  const groupedSections: { key: string; lesson: Lesson | null; items: Question[] }[] = [];
  sortedLessons.forEach((lesson) => {
    const items = filteredQuestions.filter((q) => q.lessonId === lesson.id);
    if (items.length > 0 || filterLesson === lesson.id) {
      groupedSections.push({ key: lesson.id, lesson, items });
    }
  });
  const unassignedItems = filteredQuestions.filter(
    (q) => !q.lessonId || !lessons.some((l) => l.id === q.lessonId)
  );
  if (unassignedItems.length > 0 || filterLesson === '__none__') {
    groupedSections.push({ key: '__none__', lesson: null, items: unassignedItems });
  }

  return (
    <div className="admin-canvas px-4 py-6 sm:px-8 md:py-9">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Clean Header */}
        <header className="flex flex-col justify-between gap-4 border-b border-[#e5dbd0] pb-5 sm:flex-row sm:items-end">
          <div>
            <p className="font-game text-xs font-extrabold uppercase tracking-wider text-[#8a7c6e]">
              Math Quest · SGK Toán 5 — Kết nối tri thức
            </p>
            <h1 className="mt-1 text-2xl font-black text-[#3b3532] sm:text-3xl">
              {tab === 'bank'
                ? 'Ngân hàng câu hỏi theo Bài'
                : tab === 'lessons'
                ? 'Quản lý Bài học'
                : tab === 'kangaroo'
                ? 'Đề thi Kangaroo'
                : 'Cấu hình tính điểm'}
            </h1>
            <nav className="mt-2 flex flex-wrap items-center gap-2 text-xs font-bold">
              <a
                href="/math"
                className="rounded-lg border border-[#e3d8cb] bg-white px-2.5 py-1 text-[#5c4bc4] hover:bg-[#f4f1ff]"
              >
                Trang học sinh: /math
              </a>
              <a
                href="/kangaroo"
                className="rounded-lg border border-[#e3d8cb] bg-white px-2.5 py-1 text-[#5c4bc4] hover:bg-[#f4f1ff]"
              >
                Trang Kangaroo: /kangaroo
              </a>
            </nav>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-[#e3d8cb] bg-white p-1">
              <button
                type="button"
                onClick={() => {
                  setTab('bank');
                  setEditing(null);
                  setEditingLesson(null);
                }}
                className={`rounded-lg px-3.5 py-2 text-sm font-bold transition ${
                  tab === 'bank'
                    ? 'bg-[#5c4bc4] text-white'
                    : 'text-[#6c6057] hover:bg-[#f6f1ea]'
                }`}
              >
                Câu hỏi ({questions.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('lessons');
                  setEditing(null);
                  setEditingLesson(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-bold transition ${
                  tab === 'lessons'
                    ? 'bg-[#5c4bc4] text-white'
                    : 'text-[#6c6057] hover:bg-[#f6f1ea]'
                }`}
              >
                <BookOpen size={15} />
                Bài học ({lessons.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('kangaroo');
                  setEditing(null);
                  setEditingLesson(null);
                }}
                className={`rounded-lg px-3.5 py-2 text-sm font-bold transition ${
                  tab === 'kangaroo'
                    ? 'bg-[#5c4bc4] text-white'
                    : 'text-[#6c6057] hover:bg-[#f6f1ea]'
                }`}
              >
                Kangaroo ({kangarooExams.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('settings');
                  setEditing(null);
                  setEditingLesson(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-bold transition ${
                  tab === 'settings'
                    ? 'bg-[#5c4bc4] text-white'
                    : 'text-[#6c6057] hover:bg-[#f6f1ea]'
                }`}
              >
                <Settings size={15} />
                Tính điểm
              </button>
            </div>
          </div>
        </header>

        {notice && (
          <div
            className={`rounded-xl border px-4 py-3 text-sm font-bold ${
              notice.type === 'ok'
                ? 'border-[#b9e4c3] bg-[#eefbf1] text-[#286832]'
                : 'border-[#f1bcc2] bg-[#fff1f2] text-[#a63643]'
            }`}
          >
            {notice.text}
          </div>
        )}

        {tab === 'kangaroo' ? (
          <KangarooAdmin />
        ) : tab === 'settings' ? (
          <SettingsPanel
            config={config}
            setConfig={setConfig}
            onSaved={() => showNotice('ok', 'Đã lưu cấu hình tính điểm.')}
          />
        ) : tab === 'lessons' ? (
          editingLesson ? (
            <LessonEditor
              initial={editingLesson}
              onSave={handleSaveLesson}
              onCancel={() => setEditingLesson(null)}
            />
          ) : (
            <section className="overflow-hidden rounded-2xl border border-[#e5dbd0] bg-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eee6dc] p-4 sm:p-5">
                <div className="flex flex-1 flex-wrap items-center gap-3">
                  <div className="text-sm font-semibold text-[#6e6258]">
                    Đang kiểm tra <strong className="text-[#5c4bc4]">{activeLessonSet.size}</strong>/
                    {lessons.length} bài trong buổi học hiện tại
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setEditingLesson({
                      ...emptyLesson,
                      order: sortedLessons.length ? sortedLessons[sortedLessons.length - 1].order + 1 : 1,
                    })
                  }
                  className="btn-game px-4 py-2 text-xs"
                >
                  <Plus size={16} />
                  Thêm Bài mới
                </button>
              </div>
              <div className="border-b border-[#eee6dc] bg-[#faf6f0] px-4 py-3 sm:px-5">
                <label className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
                  <span className="shrink-0 text-xs font-extrabold text-[#5d5249]">
                    Tiêu đề buổi học:
                  </span>
                  <input
                    value={config.lesson.sessionTitle}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        lesson: { ...prev.lesson, sessionTitle: e.target.value },
                      }))
                    }
                    className="admin-field max-w-md py-1.5 text-sm font-semibold"
                    placeholder="Ví dụ: Ôn tập Bài 41"
                  />
                </label>
              </div>
              <div className="divide-y divide-[#f1eae1]">
                {sortedLessons.map((lesson) => {
                  const count = questions.filter((q) => q.lessonId === lesson.id).length;
                  const isActive = activeLessonSet.has(lesson.id);
                  return (
                    <div
                      key={lesson.id}
                      className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:px-5"
                    >
                      <button
                        type="button"
                        onClick={() => toggleActiveLesson(lesson.id)}
                        title="Chọn/bỏ bài học cho buổi kiểm tra"
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 transition ${
                          isActive
                            ? 'border-[#5c4bc4] bg-[#5c4bc4] text-white'
                            : 'border-[#d3c7ba] bg-white text-transparent'
                        }`}
                      >
                        <Check size={14} strokeWidth={3} />
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-[#f3f0ff] px-2 py-0.5 text-xs font-extrabold text-[#5c4bc4]">
                            {lesson.code}
                          </span>
                          <span className="text-sm font-black text-[#3b3532]">{lesson.title}</span>
                          {lesson.volume && (
                            <span className="rounded-md bg-[#f5efe8] px-2 py-0.5 text-[11px] font-bold text-[#6e6258]">
                              Tập {lesson.volume}
                            </span>
                          )}
                        </div>
                        {lesson.description && (
                          <p className="mt-1 text-xs text-[#786d64]">{lesson.description}</p>
                        )}
                      </div>

                      <span className="shrink-0 rounded-full bg-[#faf6f0] px-2.5 py-1 text-xs font-bold text-[#6c5f55]">
                        {count} câu hỏi
                      </span>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setEditingLesson(lesson)}
                          aria-label="Sửa bài học"
                          className="rounded-lg p-2 text-[#6e6258] hover:bg-[#f4eee7] hover:text-[#3b3532]"
                        >
                          <Edit3 size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteLesson(lesson.id)}
                          aria-label="Xóa bài học"
                          className="rounded-lg p-2 text-[#b6646e] hover:bg-[#fff0f2] hover:text-[#a63643]"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  );
                })}
                {sortedLessons.length === 0 && (
                  <div className="px-6 py-12 text-center text-sm text-[#8a7d71]">
                    Chưa có bài học nào. Bấm "Thêm Bài mới" để bắt đầu.
                  </div>
                )}
              </div>
            </section>
          )
        ) : editing ? (
          <QuestionEditor
            lessons={sortedLessons}
            initial={editing}
            onSave={handleSaveQuestion}
            onCancel={() => setEditing(null)}
          />
        ) : (
          <section className="overflow-hidden rounded-2xl border border-[#e5dbd0] bg-white shadow-sm">
            {/* Toolbar */}
            <div className="flex flex-col gap-3 border-b border-[#eee6dc] p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-sm font-semibold text-[#6e6258]">
                  Tổng <strong>{questions.length}</strong> câu · Đang bật:{' '}
                  <strong className="text-[#5c4bc4]">{activeLessonSet.size}</strong> bài (
                  {lessonCount} câu sẵn sàng)
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#ddd1c4] bg-white px-3.5 py-2 text-xs font-bold text-[#4d433b] hover:bg-[#f7f2eb]"
                  >
                    <Upload size={15} />
                    Nhập JSON
                  </button>
                  <button
                    type="button"
                    onClick={handleExport}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#ddd1c4] bg-white px-3.5 py-2 text-xs font-bold text-[#4d433b] hover:bg-[#f7f2eb]"
                  >
                    <Download size={15} />
                    Xuất JSON
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({
                        ...emptyQuestion,
                        lessonId:
                          filterLesson !== 'all' && filterLesson !== '__none__'
                            ? filterLesson
                            : sortedLessons[0]?.id,
                      })
                    }
                    className="btn-game px-4 py-2 text-xs"
                  >
                    <Plus size={16} />
                    Tạo câu hỏi
                  </button>
                </div>
              </div>

              {/* Search & Filters */}
              <div className="grid gap-2.5 sm:grid-cols-[1fr_220px_160px_130px]">
                <div className="relative">
                  <Search size={16} className="absolute left-3.5 top-3 text-[#9a8e82]" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Tìm theo nội dung hoặc đáp án..."
                    className="admin-field pl-10 text-sm"
                  />
                </div>
                <select
                  value={filterLesson}
                  onChange={(e) => setFilterLesson(e.target.value)}
                  className="admin-field text-sm font-semibold"
                >
                  <option value="all">Tất cả Bài học</option>
                  {sortedLessons.map((l) => (
                    <option key={l.id} value={l.id}>
                      {formatLessonLabel(l)}
                    </option>
                  ))}
                  {unassignedItems.length > 0 && <option value="__none__">Chưa gắn Bài</option>}
                </select>
                <select
                  value={filterCategory}
                  onChange={(e) => setFilterCategory(e.target.value as Category | 'all')}
                  className="admin-field text-sm font-semibold"
                >
                  <option value="all">Tất cả dạng bài</option>
                  {CATEGORY_ORDER.map((cat) => (
                    <option key={cat} value={cat}>
                      {categoryLabels[cat]}
                    </option>
                  ))}
                </select>
                <select
                  value={filterDifficulty}
                  onChange={(e) => setFilterDifficulty(e.target.value as Difficulty | 'all')}
                  className="admin-field text-sm font-semibold"
                >
                  <option value="all">Mọi độ khó</option>
                  {(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => (
                    <option key={d} value={d}>
                      {difficultyLabels[d]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Question List grouped by "Bài" */}
            <div>
              {groupedSections.map((section) => {
                const isLessonActive = section.lesson
                  ? activeLessonSet.has(section.lesson.id)
                  : false;
                return (
                  <div key={section.key} className="border-b border-[#ece3d9] last:border-b-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-[#faf6f0] px-4 py-2.5 sm:px-5">
                      <div className="flex flex-wrap items-center gap-2">
                        <BookOpen size={15} className="text-[#5c4bc4]" />
                        <span className="text-sm font-black text-[#3b3532]">
                          {section.lesson
                            ? formatLessonLabel(section.lesson)
                            : 'Chưa gắn Bài học'}
                        </span>
                        {section.lesson?.volume && (
                          <span className="rounded bg-white px-2 py-0.5 text-[11px] font-bold text-[#786d64] ring-1 ring-[#e5dbd0]">
                            Tập {section.lesson.volume}
                          </span>
                        )}
                        <span className="text-xs font-bold text-[#8a7d71]">
                          ({section.items.length} câu)
                        </span>
                        {section.lesson && (
                          <button
                            type="button"
                            onClick={() => toggleActiveLesson(section.lesson!.id)}
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold transition ${
                              isLessonActive
                                ? 'bg-[#5c4bc4] text-white'
                                : 'bg-[#e8e0d6] text-[#6d6258] hover:bg-[#dad0c3]'
                            }`}
                          >
                            {isLessonActive ? 'Đang kiểm tra' : 'Bật kiểm tra'}
                          </button>
                        )}
                      </div>
                      {section.lesson && (
                        <button
                          type="button"
                          onClick={() =>
                            setEditing({ ...emptyQuestion, lessonId: section.lesson!.id })
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-[#5c4bc4] ring-1 ring-[#ddd1c4] hover:bg-[#f3f0ff]"
                        >
                          <Plus size={13} />
                          Thêm câu
                        </button>
                      )}
                    </div>

                    <div className="divide-y divide-[#f1eae1]">
                      {section.items.map((q) => (
                        <div
                          key={q.id}
                          className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:px-5"
                        >
                          <button
                            type="button"
                            onClick={() => toggleLesson(q.id)}
                            title="Chọn/bỏ câu hỏi cho buổi học"
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 transition ${
                              q.inLesson !== false
                                ? 'border-[#5c4bc4] bg-[#5c4bc4] text-white'
                                : 'border-[#d3c7ba] bg-white text-transparent'
                            }`}
                          >
                            <Check size={14} strokeWidth={3} />
                          </button>

                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-bold text-[#3b3532]">{q.text}</p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs font-semibold text-[#786d64]">
                              <span className="rounded-md bg-[#f5efe8] px-2 py-0.5 text-[#5a4e45]">
                                {categoryLabels[q.category]}
                              </span>
                              <span
                                className={`rounded-md px-2 py-0.5 ${
                                  q.difficulty === 'easy'
                                    ? 'bg-[#eaf8ed] text-[#2f7c42]'
                                    : q.difficulty === 'medium'
                                    ? 'bg-[#fff6dc] text-[#9b6c11]'
                                    : 'bg-[#ffedf0] text-[#b44351]'
                                }`}
                              >
                                {difficultyLabels[q.difficulty]}
                              </span>
                              {q.image && (
                                <span className="inline-flex items-center gap-1 text-[#5c4bc4]">
                                  <ImageIcon size={13} />
                                  Có ảnh
                                </span>
                              )}
                              <span className="truncate">Đáp án: {q.answer}</span>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleEdit(q)}
                              aria-label="Sửa"
                              className="rounded-lg p-2 text-[#6e6258] hover:bg-[#f4eee7] hover:text-[#3b3532]"
                            >
                              <Edit3 size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDuplicate(q)}
                              aria-label="Nhân bản"
                              className="rounded-lg p-2 text-[#6e6258] hover:bg-[#f4eee7] hover:text-[#3b3532]"
                            >
                              <Copy size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(q.id)}
                              aria-label="Xóa"
                              className="rounded-lg p-2 text-[#b6646e] hover:bg-[#fff0f2] hover:text-[#a63643]"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </div>
                      ))}
                      {section.items.length === 0 && (
                        <div className="px-5 py-6 text-center text-xs text-[#8a7d71]">
                          Chưa có câu hỏi nào trong bài này.
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {groupedSections.length === 0 && (
                <div className="px-6 py-12 text-center text-sm text-[#8a7d71]">
                  Không có câu hỏi nào phù hợp với bộ lọc hiện tại.
                </div>
              )}
            </div>
          </section>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json"
          className="hidden"
          onChange={handleImport}
        />
      </div>
    </div>
  );
}

function QuestionEditor({
  lessons,
  initial,
  onSave,
  onCancel,
}: {
  lessons: Lesson[];
  initial: Question;
  onSave: (q: Question) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState<Question>(initial);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const update = (patch: Partial<Question>) => setForm((prev) => ({ ...prev, ...patch }));

  const handleImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => update({ image: String(reader.result || '') });
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const validationError = validateQuestionAnswerOptions(form);

  const canSave = (() => {
    if (!form.text.trim()) return false;
    if (form.category === 'matching') {
      return (form.pairs || []).some((p) => p.left.trim() && p.right.trim());
    }
    if (!form.answer.trim()) return false;
    return validationError === null;
  })();

  return (
    <div className="rounded-2xl border border-[#e5dbd0] bg-white p-5 shadow-sm sm:p-7">
      <button
        type="button"
        onClick={onCancel}
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#6f6359] hover:text-[#3b3532]"
      >
        <ArrowLeft size={15} />
        Quay lại danh sách
      </button>

      <h2 className="text-xl font-black text-[#3b3532]">
        {form.id ? 'Chỉnh sửa câu hỏi' : 'Tạo câu hỏi mới'}
      </h2>

      <div className="mt-5 space-y-5">
        <div>
          <label className="mb-1.5 block text-sm font-bold text-[#4a4038]">Nội dung câu hỏi</label>
          <textarea
            rows={3}
            value={form.text}
            onChange={(e) => update({ text: e.target.value })}
            placeholder="Ví dụ: Kết quả của 3,5 + 2,75 là bao nhiêu?"
            className="admin-field resize-y"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-sm font-bold text-[#4a4038]">
              Bài học (Kết nối tri thức)
            </label>
            <select
              value={form.lessonId || ''}
              onChange={(e) => update({ lessonId: e.target.value || undefined })}
              className="admin-field"
            >
              <option value="">— Chưa gắn Bài —</option>
              {lessons.map((l) => (
                <option key={l.id} value={l.id}>
                  {formatLessonLabel(l)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-bold text-[#4a4038]">Dạng bài</label>
            <select
              value={form.category}
              onChange={(e) => {
                const nextCat = e.target.value as Category;
                update({
                  category: nextCat,
                  options:
                    nextCat === 'true-false'
                      ? ['Đúng', 'Sai']
                      : nextCat === 'multiple-choice' || nextCat === 'sorting'
                      ? form.options?.length
                        ? form.options
                        : ['', '', '', '']
                      : undefined,
                  answer: nextCat === 'true-false' ? 'Đúng' : form.answer,
                });
              }}
              className="admin-field"
            >
              {CATEGORY_ORDER.map((cat) => (
                <option key={cat} value={cat}>
                  {categoryLabels[cat]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-bold text-[#4a4038]">Độ khó</label>
            <select
              value={form.difficulty}
              onChange={(e) => update({ difficulty: e.target.value as Difficulty })}
              className="admin-field"
            >
              {(['easy', 'medium', 'hard'] as Difficulty[]).map((level) => (
                <option key={level} value={level}>
                  {difficultyLabels[level]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Optional Image */}
        <div>
          <label className="mb-1.5 block text-sm font-bold text-[#4a4038]">
            Hình ảnh minh họa <span className="font-normal text-[#8a7d71]">(không bắt buộc)</span>
          </label>
          <div className="flex flex-wrap gap-2">
            <input
              value={form.image || ''}
              onChange={(e) => update({ image: e.target.value })}
              placeholder="Dán URL hình ảnh hoặc tải ảnh lên..."
              className="admin-field flex-1"
            />
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#ddd1c4] bg-white px-3.5 py-2 text-xs font-bold text-[#4d433b] hover:bg-[#f7f2eb]"
            >
              <ImageIcon size={15} />
              Tải ảnh
            </button>
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleImageFile}
            />
          </div>
          {form.image && (
            <div className="mt-2 flex items-center gap-3">
              <img
                src={form.image}
                alt="Xem trước"
                className="h-20 rounded-lg border border-[#e3d8cb] object-contain bg-[#faf7f2] p-1"
              />
              <button
                type="button"
                onClick={() => update({ image: '' })}
                className="text-xs font-bold text-[#b44351] hover:underline"
              >
                Xóa ảnh
              </button>
            </div>
          )}
        </div>

        {/* Answer & Options by Category */}
        {form.category === 'true-false' && (
          <div>
            <label className="mb-1.5 block text-sm font-bold text-[#4a4038]">Đáp án đúng</label>
            <div className="flex gap-3">
              {['Đúng', 'Sai'].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => update({ answer: val, options: ['Đúng', 'Sai'] })}
                  className={`rounded-xl border-2 px-5 py-2.5 text-sm font-extrabold ${
                    form.answer === val
                      ? 'border-[#5c4bc4] bg-[#f3f0ff] text-[#5c4bc4]'
                      : 'border-[#e2d8cc] bg-white text-[#5d5249]'
                  }`}
                >
                  {val}
                </button>
              ))}
            </div>
          </div>
        )}

        {(form.category === 'multiple-choice' || form.category === 'sorting') && (
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-bold text-[#4a4038]">
                {form.category === 'sorting' ? 'Các thẻ cần sắp xếp' : 'Các lựa chọn'}
              </label>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {(form.options || ['', '', '', '']).map((opt, idx) => (
                  <input
                    key={idx}
                    value={opt}
                    onChange={(e) => {
                      const next = [...(form.options || ['', '', '', ''])];
                      next[idx] = e.target.value;
                      update({ options: next });
                    }}
                    placeholder={`Lựa chọn ${idx + 1}`}
                    className="admin-field"
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-bold text-[#4a4038]">Đáp án đúng</label>
              <input
                value={form.answer}
                onChange={(e) => update({ answer: e.target.value })}
                placeholder={
                  form.category === 'sorting'
                    ? 'Ví dụ: 1,25|1,5|1,75|2 (ngăn cách bằng dấu |)'
                    : 'Nhập chính xác lựa chọn đúng'
                }
                className="admin-field"
              />
            </div>
          </div>
        )}

        {form.category === 'missing' && (
          <div>
            <label className="mb-1.5 block text-sm font-bold text-[#4a4038]">Đáp án đúng</label>
            <input
              value={form.answer}
              onChange={(e) => update({ answer: e.target.value })}
              placeholder="Ví dụ: 4,5 (chấp nhận cả 4.5)"
              className="admin-field"
            />
          </div>
        )}

        {form.category === 'matching' && (
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-sm font-bold text-[#4a4038]">Các cặp tương ứng đúng</label>
              <button
                type="button"
                onClick={() =>
                  update({ pairs: [...(form.pairs || []), { left: '', right: '' }] })
                }
                className="inline-flex items-center gap-1 text-xs font-bold text-[#5c4bc4]"
              >
                <Plus size={14} />
                Thêm cặp
              </button>
            </div>
            <div className="space-y-2">
              {(form.pairs || []).map((pair, idx) => (
                <div key={idx} className="flex gap-2">
                  <input
                    value={pair.left}
                    onChange={(e) => {
                      const next = (form.pairs || []).map((p, i) =>
                        i === idx ? { ...p, left: e.target.value } : p
                      );
                      update({ pairs: next });
                    }}
                    placeholder="Vế trái (vd: 1/2)"
                    className="admin-field"
                  />
                  <input
                    value={pair.right}
                    onChange={(e) => {
                      const next = (form.pairs || []).map((p, i) =>
                        i === idx ? { ...p, right: e.target.value } : p
                      );
                      update({ pairs: next });
                    }}
                    placeholder="Vế phải (vd: 0,5)"
                    className="admin-field"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      update({
                        pairs: (form.pairs || []).filter((_, i) => i !== idx),
                      })
                    }
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#ead8d8] text-[#b44351] hover:bg-[#fff0f2]"
                  >
                    <Minus size={16} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {form.category !== 'matching' && form.category !== 'true-false' && (
          <div>
            <label className="mb-1.5 block text-sm font-bold text-[#4a4038]">
              Đáp án thay thế chấp nhận <span className="font-normal text-[#8a7d71]">(ngăn cách bởi dấu ;)</span>
            </label>
            <input
              value={(form.alternatives || []).join('; ')}
              onChange={(e) =>
                update({
                  alternatives: e.target.value
                    .split(';')
                    .map((v) => v.trim())
                    .filter(Boolean),
                })
              }
              placeholder="Ví dụ: 6.25; 6,250"
              className="admin-field"
            />
          </div>
        )}

        <label className="flex items-center gap-2.5 text-sm font-bold text-[#4a4038]">
          <input
            type="checkbox"
            checked={form.inLesson !== false}
            onChange={(e) => update({ inLesson: e.target.checked })}
            className="h-4 w-4 accent-[#5c4bc4]"
          />
          Đưa câu hỏi này vào bộ câu hỏi của buổi học
        </label>

        {validationError && (
          <div className="rounded-xl border border-[#f1bcc2] bg-[#fff1f2] px-4 py-3 text-xs font-bold text-[#a63643]">
            {validationError}
          </div>
        )}
      </div>

      <div className="mt-6 flex justify-end gap-3 border-t border-[#eee6dc] pt-5">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-[#ddd1c4] px-5 py-2.5 text-sm font-bold text-[#5e5248] hover:bg-[#f7f2eb]"
        >
          Hủy
        </button>
        <button
          type="button"
          disabled={!canSave}
          onClick={() => onSave(form)}
          className="btn-game px-6 py-2.5 text-sm"
        >
          <Save size={16} />
          Lưu câu hỏi
        </button>
      </div>
    </div>
  );
}

function LessonEditor({
  initial,
  onSave,
  onCancel,
}: {
  initial: Lesson;
  onSave: (lesson: Lesson) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState<Lesson>(initial);
  const canSave = Boolean(form.code.trim() && form.title.trim());

  return (
    <div className="rounded-2xl border border-[#e5dbd0] bg-white p-5 shadow-sm sm:p-7">
      <button
        type="button"
        onClick={onCancel}
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#6f6359] hover:text-[#3b3532]"
      >
        <ArrowLeft size={15} />
        Quay lại danh sách Bài học
      </button>

      <h2 className="text-xl font-black text-[#3b3532]">
        {form.id ? 'Chỉnh sửa Bài học' : 'Thêm Bài học mới'}
      </h2>

      <div className="mt-5 space-y-4">
        <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
          <div>
            <label className="mb-1.5 block text-sm font-bold text-[#4a4038]">Số hiệu</label>
            <input
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              placeholder="Ví dụ: Bài 41"
              className="admin-field"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-bold text-[#4a4038]">Tên bài học</label>
            <input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Ví dụ: Tìm giá trị phần trăm của một số"
              className="admin-field"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-bold text-[#4a4038]">Tập sách</label>
            <select
              value={form.volume || 1}
              onChange={(e) => setForm({ ...form, volume: Number(e.target.value) })}
              className="admin-field"
            >
              <option value={1}>Tập 1</option>
              <option value={2}>Tập 2</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-bold text-[#4a4038]">Thứ tự sắp xếp</label>
            <input
              type="number"
              min={1}
              value={form.order}
              onChange={(e) => setForm({ ...form, order: Number(e.target.value) || 1 })}
              className="admin-field"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-bold text-[#4a4038]">
            Ghi chú kiến thức <span className="font-normal text-[#8a7d71]">(không bắt buộc)</span>
          </label>
          <textarea
            rows={2}
            value={form.description || ''}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Ví dụ: Tìm a% của một số và bài toán giảm giá thực tế."
            className="admin-field resize-y"
          />
        </div>
      </div>

      <div className="mt-6 flex justify-end gap-3 border-t border-[#eee6dc] pt-5">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-[#ddd1c4] px-5 py-2.5 text-sm font-bold text-[#5e5248] hover:bg-[#f7f2eb]"
        >
          Hủy
        </button>
        <button
          type="button"
          disabled={!canSave}
          onClick={() => onSave(form)}
          className="btn-game px-6 py-2.5 text-sm"
        >
          <Save size={16} />
          Lưu bài học
        </button>
      </div>
    </div>
  );
}

function SettingsPanel({
  config,
  setConfig,
  onSaved,
}: {
  config: AppConfig;
  setConfig: React.Dispatch<React.SetStateAction<AppConfig>>;
  onSaved: () => void;
}) {
  const [draft, setDraft] = useState<AppConfig>(config);

  const handleSave = () => {
    setConfig((prev) => ({
      ...prev,
      scoring: draft.scoring,
      lesson: {
        ...prev.lesson,
        questionsPerCategory: draft.lesson.questionsPerCategory,
      },
    }));
    onSaved();
  };

  const handleReset = () => {
    const nextScoring = defaultConfig.scoring;
    const nextCount = defaultConfig.lesson.questionsPerCategory;
    setDraft((prev) => ({
      ...prev,
      scoring: nextScoring,
      lesson: { ...prev.lesson, questionsPerCategory: nextCount },
    }));
    setConfig((prev) => ({
      ...prev,
      scoring: nextScoring,
      lesson: { ...prev.lesson, questionsPerCategory: nextCount },
    }));
    onSaved();
  };

  return (
    <div className="space-y-6 rounded-2xl border border-[#e5dbd0] bg-white p-5 shadow-sm sm:p-7">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-sm font-bold text-[#4a4038]">
            Điểm cơ bản (mỗi câu đúng)
          </label>
          <input
            type="number"
            min={1}
            value={draft.scoring.basePoints}
            onChange={(e) =>
              setDraft({
                ...draft,
                scoring: { ...draft.scoring, basePoints: Math.max(1, Number(e.target.value) || 10) },
              })
            }
            className="admin-field"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-bold text-[#4a4038]">
            Số câu mặc định mỗi dạng bài
          </label>
          <input
            type="number"
            min={1}
            max={10}
            value={draft.lesson.questionsPerCategory}
            onChange={(e) =>
              setDraft({
                ...draft,
                lesson: {
                  ...draft.lesson,
                  questionsPerCategory: Math.min(10, Math.max(1, Number(e.target.value) || 1)),
                },
              })
            }
            className="admin-field"
          />
        </div>
      </div>

      {/* Difficulty Multipliers */}
      <div>
        <h3 className="mb-2 text-sm font-black text-[#3b3532]">Hệ số độ khó</h3>
        <div className="grid grid-cols-3 gap-3">
          {(['easy', 'medium', 'hard'] as Difficulty[]).map((level) => (
            <div key={level}>
              <label className="mb-1 block text-xs font-bold text-[#786d64]">
                {difficultyLabels[level]}
              </label>
              <input
                type="number"
                step="0.1"
                min="0.5"
                value={draft.scoring.difficultyMultipliers[level]}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    scoring: {
                      ...draft.scoring,
                      difficultyMultipliers: {
                        ...draft.scoring.difficultyMultipliers,
                        [level]: Number(e.target.value) || 1,
                      },
                    },
                  })
                }
                className="admin-field"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Hints */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-sm font-bold text-[#4a4038]">
            Số gợi ý miễn phí mỗi ngày
          </label>
          <input
            type="number"
            min={0}
            value={draft.scoring.freeDailyHints}
            onChange={(e) =>
              setDraft({
                ...draft,
                scoring: {
                  ...draft.scoring,
                  freeDailyHints: Math.max(0, Number(e.target.value) || 0),
                },
              })
            }
            className="admin-field"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-bold text-[#4a4038]">
            Điểm trừ khi dùng gợi ý thêm
          </label>
          <input
            type="number"
            min={0}
            value={draft.scoring.extraHintPenalty}
            onChange={(e) =>
              setDraft({
                ...draft,
                scoring: {
                  ...draft.scoring,
                  extraHintPenalty: Math.max(0, Number(e.target.value) || 0),
                },
              })
            }
            className="admin-field"
          />
        </div>
      </div>

      <div className="flex flex-wrap justify-between gap-3 border-t border-[#eee6dc] pt-5">
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#ddd1c4] px-4 py-2.5 text-sm font-bold text-[#6e6258] hover:bg-[#f7f2eb]"
        >
          <RotateCcw size={15} />
          Khôi phục mặc định
        </button>
        <button type="button" onClick={handleSave} className="btn-game px-6 py-2.5 text-sm">
          <Save size={16} />
          Lưu cấu hình tính điểm
        </button>
      </div>
    </div>
  );
}
