import { useRef, useState } from 'react';
import {
  ArrowLeft,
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
import type { AppConfig, Category, Difficulty, Question } from '../types';
import {
  CATEGORY_ORDER,
  categoryLabels,
  defaultConfig,
  difficultyLabels,
  emptyQuestion,
} from '../data/defaultQuestions';

type TeacherAdminProps = {
  questions: Question[];
  setQuestions: React.Dispatch<React.SetStateAction<Question[]>>;
  config: AppConfig;
  setConfig: React.Dispatch<React.SetStateAction<AppConfig>>;
};

type AdminTab = 'bank' | 'settings';

export function TeacherAdmin({
  questions,
  setQuestions,
  config,
  setConfig,
}: TeacherAdminProps) {
  const [tab, setTab] = useState<AdminTab>('bank');
  const [editing, setEditing] = useState<Question | null>(null);
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState<Category | 'all'>('all');
  const [filterDifficulty, setFilterDifficulty] = useState<Difficulty | 'all'>('all');
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const showNotice = (type: 'ok' | 'err', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => setNotice(null), 4000);
  };

  const filteredQuestions = questions.filter((q) => {
    if (filterCategory !== 'all' && q.category !== filterCategory) return false;
    if (filterDifficulty !== 'all' && q.difficulty !== filterDifficulty) return false;
    if (search.trim()) {
      const hay = `${q.text} ${q.answer} ${categoryLabels[q.category]}`.toLocaleLowerCase('vi-VN');
      if (!hay.includes(search.trim().toLocaleLowerCase('vi-VN'))) return false;
    }
    return true;
  });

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
      config,
      questions,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'math-quest-bank.json';
    link.click();
    URL.revokeObjectURL(url);
    showNotice('ok', 'Đã xuất ngân hàng câu hỏi ra file JSON.');
  };

  const handleImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const list: unknown = Array.isArray(parsed) ? parsed : parsed?.questions;
        if (!Array.isArray(list) || list.length === 0) {
          showNotice('err', 'File JSON không chứa danh sách câu hỏi hợp lệ.');
          return;
        }
        const valid = list.filter(
          (item): item is Question =>
            Boolean(item) &&
            typeof item === 'object' &&
            typeof (item as Question).text === 'string' &&
            typeof (item as Question).category === 'string' &&
            typeof (item as Question).difficulty === 'string'
        );
        if (valid.length === 0) {
          showNotice('err', 'Không tìm thấy câu hỏi hợp lệ trong file.');
          return;
        }
        setQuestions(valid);
        if (parsed && !Array.isArray(parsed) && parsed.config?.scoring) {
          setConfig(parsed.config);
        }
        showNotice('ok', `Đã nhập thành công ${valid.length} câu hỏi.`);
      } catch {
        showNotice('err', 'Không thể đọc file JSON. Vui lòng kiểm tra định dạng.');
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  const lessonCount = questions.filter((q) => q.inLesson !== false).length;

  return (
    <div className="admin-canvas px-4 py-6 sm:px-8 md:py-9">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Clean Header */}
        <header className="flex flex-col justify-between gap-4 border-b border-[#e5dbd0] pb-5 sm:flex-row sm:items-end">
          <div>
            <p className="font-game text-xs font-extrabold uppercase tracking-wider text-[#8a7c6e]">
              Math Quest · Quản trị giáo viên
            </p>
            <h1 className="mt-1 text-2xl font-black text-[#3b3532] sm:text-3xl">
              {tab === 'bank' ? 'Ngân hàng câu hỏi' : 'Cài đặt buổi học & tính điểm'}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-[#e3d8cb] bg-white p-1">
              <button
                type="button"
                onClick={() => {
                  setTab('bank');
                  setEditing(null);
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
                  setTab('settings');
                  setEditing(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-bold transition ${
                  tab === 'settings'
                    ? 'bg-[#5c4bc4] text-white'
                    : 'text-[#6c6057] hover:bg-[#f6f1ea]'
                }`}
              >
                <Settings size={15} />
                Cài đặt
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

        {tab === 'settings' ? (
          <SettingsPanel
            config={config}
            setConfig={setConfig}
            onSaved={() => showNotice('ok', 'Đã lưu cấu hình buổi học và điểm số.')}
          />
        ) : editing ? (
          <QuestionEditor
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
                  Tổng <strong>{questions.length}</strong> câu · Đang chọn cho buổi học:{' '}
                  <strong className="text-[#5c4bc4]">{lessonCount}</strong> câu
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
                    onClick={() => setEditing({ ...emptyQuestion })}
                    className="btn-game px-4 py-2 text-xs"
                  >
                    <Plus size={16} />
                    Tạo câu hỏi
                  </button>
                </div>
              </div>

              {/* Search & Filters */}
              <div className="grid gap-2.5 sm:grid-cols-[1fr_180px_140px]">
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

            {/* Question List */}
            <div className="divide-y divide-[#f1eae1]">
              {filteredQuestions.map((q) => (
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

              {filteredQuestions.length === 0 && (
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
  initial,
  onSave,
  onCancel,
}: {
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

  const canSave = (() => {
    if (!form.text.trim()) return false;
    if (form.category === 'matching') {
      return (form.pairs || []).some((p) => p.left.trim() && p.right.trim());
    }
    return Boolean(form.answer.trim());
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

        <div className="grid gap-4 sm:grid-cols-2">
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
    setConfig(draft);
    onSaved();
  };

  const handleReset = () => {
    setDraft(defaultConfig);
    setConfig(defaultConfig);
    onSaved();
  };

  return (
    <div className="space-y-5 rounded-2xl border border-[#e5dbd0] bg-white p-5 shadow-sm sm:p-7">
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-sm font-bold text-[#4a4038]">Tiêu đề buổi học</label>
          <input
            value={draft.lesson.sessionTitle}
            onChange={(e) =>
              setDraft({ ...draft, lesson: { ...draft.lesson, sessionTitle: e.target.value } })
            }
            className="admin-field"
          />
        </div>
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
      </div>

      <label className="flex items-center gap-2.5 text-sm font-bold text-[#4a4038]">
        <input
          type="checkbox"
          checked={draft.lesson.onlyLessonQuestions}
          onChange={(e) =>
            setDraft({
              ...draft,
              lesson: { ...draft.lesson, onlyLessonQuestions: e.target.checked },
            })
          }
          className="h-4 w-4 accent-[#5c4bc4]"
        />
        Chỉ sử dụng các câu hỏi đã tích chọn "Trong buổi học"
      </label>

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
          Lưu cài đặt
        </button>
      </div>
    </div>
  );
}
