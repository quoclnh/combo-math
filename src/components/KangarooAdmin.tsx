import { useRef, useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import {
  ArrowLeft,
  Check,
  Download,
  Edit3,
  Image as ImageIcon,
  Plus,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import type { KangarooChoice, KangarooExam, KangarooQuestion } from '../types';
import { convexApi } from '../logic/convexApi';
import {
  KANGAROO_CHOICES,
  KANGAROO_DEFAULT_DURATION_MINUTES,
  getKangarooPointsForNumber,
} from '../logic/kangarooScoring';

const emptyExamDraft = (): KangarooExam => ({
  id: '',
  title: '',
  year: new Date().getFullYear(),
  durationMinutes: KANGAROO_DEFAULT_DURATION_MINUTES,
  description: '',
  active: true,
});

const emptyQuestionDraft = (examId: string, nextNumber: number): KangarooQuestion => ({
  id: '',
  examId,
  number: nextNumber,
  points: getKangarooPointsForNumber(nextNumber),
  textVi: '',
  textEn: '',
  image: '',
  options: ['', '', '', '', ''],
  answer: 'A',
});

export function KangarooAdmin() {
  const exams = useQuery(convexApi.kangaroo.listExams, {}) ?? [];
  const [selectedExamId, setSelectedExamId] = useState<string>('');
  const activeExamId = selectedExamId || exams[0]?.id || '';

  const questions =
    useQuery(convexApi.kangaroo.listQuestions, activeExamId ? { examId: activeExamId } : 'skip') ??
    [];

  const saveExamMutation = useMutation(convexApi.kangaroo.saveExam);
  const deleteExamMutation = useMutation(convexApi.kangaroo.deleteExam);
  const upsertQuestionMutation = useMutation(convexApi.kangaroo.upsertQuestion);
  const deleteQuestionMutation = useMutation(convexApi.kangaroo.deleteQuestion);
  const replaceQuestionsMutation = useMutation(convexApi.kangaroo.replaceExamQuestions);

  const [editingExam, setEditingExam] = useState<KangarooExam | null>(null);
  const [editingQuestion, setEditingQuestion] = useState<KangarooQuestion | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const showNotice = (type: 'ok' | 'err', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => setNotice(null), 4000);
  };

  const handleSaveExam = async (draft: KangarooExam) => {
    const id = draft.id || `kangaroo-exam-${Date.now().toString(36)}`;
    await saveExamMutation({
      exam: {
        id,
        title: draft.title.trim(),
        year: draft.year ? Number(draft.year) : undefined,
        durationMinutes: Math.max(
          1,
          Number(draft.durationMinutes) || KANGAROO_DEFAULT_DURATION_MINUTES
        ),
        description: draft.description?.trim() || undefined,
        active: draft.active ?? true,
      },
    });
    setSelectedExamId(id);
    setEditingExam(null);
    showNotice('ok', 'Đã lưu đề thi Kangaroo.');
  };

  const handleDeleteExam = async (exam: KangarooExam) => {
    if (!window.confirm(`Xóa đề thi "${exam.title}" và toàn bộ câu hỏi bên trong?`)) return;
    await deleteExamMutation({ examId: exam.id });
    if (selectedExamId === exam.id) setSelectedExamId('');
    showNotice('ok', 'Đã xóa đề thi Kangaroo.');
  };

  const handleToggleExamActive = async (exam: KangarooExam) => {
    const nextActive = exam.active === false;
    await saveExamMutation({
      exam: {
        id: exam.id,
        title: exam.title,
        year: exam.year,
        durationMinutes: exam.durationMinutes,
        description: exam.description,
        active: nextActive,
      },
    });
  };

  const handleSaveQuestion = async (draft: KangarooQuestion) => {
    const num = Math.min(30, Math.max(1, Number(draft.number) || 1));
    await upsertQuestionMutation({
      question: {
        id: draft.id || `kangaroo-q-${Date.now().toString(36)}`,
        examId: draft.examId,
        number: num,
        points: getKangarooPointsForNumber(num),
        textVi: draft.textVi.trim(),
        textEn: draft.textEn?.trim() || undefined,
        image: draft.image?.trim() || undefined,
        options: [
          draft.options[0].trim(),
          draft.options[1].trim(),
          draft.options[2].trim(),
          draft.options[3].trim(),
          draft.options[4].trim(),
        ],
        optionImages: draft.optionImages?.some((img) => Boolean(img?.trim()))
          ? [
              draft.optionImages[0]?.trim() || '',
              draft.optionImages[1]?.trim() || '',
              draft.optionImages[2]?.trim() || '',
              draft.optionImages[3]?.trim() || '',
              draft.optionImages[4]?.trim() || '',
            ]
          : undefined,
        answer: draft.answer,
      },
    });
    setEditingQuestion(null);
    showNotice('ok', `Đã lưu câu ${num}.`);
  };

  const handleExport = () => {
    const exam = exams.find((e) => e.id === activeExamId);
    if (!exam) return;
    const blob = new Blob([JSON.stringify({ exam, questions }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${exam.id}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeExamId) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const list: unknown = Array.isArray(parsed) ? parsed : parsed?.questions;
        if (!Array.isArray(list) || list.length === 0) {
          showNotice('err', 'File JSON không chứa mảng "questions" hợp lệ.');
          return;
        }
        const validated: KangarooQuestion[] = [];
        for (let i = 0; i < list.length; i += 1) {
          const item = list[i] as Record<string, unknown>;
          const num = Math.min(30, Math.max(1, Number(item.number) || i + 1));
          const textVi = typeof item.textVi === 'string' ? item.textVi.trim() : '';
          const rawOpts = Array.isArray(item.options) ? item.options : [];
          const answer = String(item.answer || '').toUpperCase() as KangarooChoice;
          if (!textVi || rawOpts.length !== 5 || !KANGAROO_CHOICES.includes(answer)) {
            showNotice(
              'err',
              `Câu #${i + 1} không hợp lệ (cần textVi, đủ 5 options A–E, và answer thuộc A–E).`
            );
            return;
          }
          validated.push({
            id:
              typeof item.id === 'string' && item.id.trim()
                ? item.id.trim()
                : `kangaroo-q-${Date.now()}-${i}`,
            examId: activeExamId,
            number: num,
            points: getKangarooPointsForNumber(num),
            textVi,
            textEn:
              typeof item.textEn === 'string' && item.textEn.trim() ? item.textEn.trim() : undefined,
            image:
              typeof item.image === 'string' && item.image.trim() ? item.image.trim() : undefined,
            options: [
              String(rawOpts[0]).trim(),
              String(rawOpts[1]).trim(),
              String(rawOpts[2]).trim(),
              String(rawOpts[3]).trim(),
              String(rawOpts[4]).trim(),
            ],
            optionImages:
              Array.isArray(item.optionImages) && item.optionImages.length === 5
                ? [
                    String(item.optionImages[0] ?? '').trim(),
                    String(item.optionImages[1] ?? '').trim(),
                    String(item.optionImages[2] ?? '').trim(),
                    String(item.optionImages[3] ?? '').trim(),
                    String(item.optionImages[4] ?? '').trim(),
                  ]
                : undefined,
            answer,
          });
        }
        await replaceQuestionsMutation({ examId: activeExamId, questions: validated });
        showNotice('ok', `Đã nhập ${validated.length} câu hỏi Kangaroo.`);
      } catch {
        showNotice('err', 'Không thể đọc file JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  if (editingExam) {
    return (
      <ExamEditor
        initial={editingExam}
        onSave={handleSaveExam}
        onCancel={() => setEditingExam(null)}
      />
    );
  }

  if (editingQuestion) {
    return (
      <QuestionEditor
        initial={editingQuestion}
        onSave={handleSaveQuestion}
        onCancel={() => setEditingQuestion(null)}
      />
    );
  }

  const nextNum =
    questions.length > 0 ? Math.min(30, Math.max(...questions.map((q) => q.number)) + 1) : 1;

  return (
    <div className="space-y-5">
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

      {/* Exams List */}
      <section className="overflow-hidden rounded-2xl border border-[#e5dbd0] bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eee6dc] p-4 sm:p-5">
          <p className="text-sm font-semibold text-[#6e6258]">
            Đang hiện <strong className="text-[#5c4bc4]">{exams.filter((e) => e.active !== false).length}</strong>/
            {exams.length} đề thi tại <code className="font-bold">/kangaroo</code>
          </p>
          <button
            type="button"
            onClick={() => setEditingExam(emptyExamDraft())}
            className="btn-game px-4 py-2 text-xs"
          >
            <Plus size={16} />
            Tạo đề thi mới
          </button>
        </div>

        <div className="divide-y divide-[#f1eae1]">
          {exams.map((exam) => {
            const isSelected = exam.id === activeExamId;
            const isActive = exam.active !== false;
            return (
              <div
                key={exam.id}
                onClick={() => setSelectedExamId(exam.id)}
                className={`flex cursor-pointer items-center justify-between gap-3 px-4 py-3.5 sm:px-5 ${
                  isSelected ? 'bg-[#f4f1ff]' : 'hover:bg-[#faf6f0]'
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleToggleExamActive(exam);
                    }}
                    title={isActive ? 'Đang hiện ở /kangaroo (bấm để ẩn)' : 'Đang ẩn ở /kangaroo (bấm để hiện)'}
                    aria-label={isActive ? 'Ẩn đề thi' : 'Hiện đề thi'}
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 transition ${
                      isActive
                        ? 'border-[#5c4bc4] bg-[#5c4bc4] text-white'
                        : 'border-[#d3c7ba] bg-white text-transparent'
                    }`}
                  >
                    <Check size={14} strokeWidth={3} />
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className={`text-sm font-black ${isActive ? 'text-[#3b3532]' : 'text-[#8a7d71]'}`}>
                      {exam.title}
                      {exam.year ? ` (${exam.year})` : ''}
                    </p>
                    <p className="text-xs font-semibold text-[#786d64]">
                      {exam.durationMinutes} phút
                      {exam.description ? ` · ${exam.description}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => setEditingExam(exam)}
                    className="rounded-lg p-2 text-[#6e6258] hover:bg-white"
                  >
                    <Edit3 size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteExam(exam)}
                    className="rounded-lg p-2 text-[#b6646e] hover:bg-[#fff0f2]"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            );
          })}
          {exams.length === 0 && (
            <div className="px-6 py-8 text-center text-sm text-[#8a7d71]">
              Chưa có đề thi nào. Bấm "Tạo đề thi mới" để bắt đầu.
            </div>
          )}
        </div>
      </section>

      {/* Questions inside selected exam */}
      {activeExamId && (
        <section className="overflow-hidden rounded-2xl border border-[#e5dbd0] bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eee6dc] p-4 sm:p-5">
            <span className="text-sm font-bold text-[#3b3532]">
              Câu hỏi ({questions.length}/30)
            </span>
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
                onClick={() => setEditingQuestion(emptyQuestionDraft(activeExamId, nextNum))}
                className="btn-game px-4 py-2 text-xs"
              >
                <Plus size={16} />
                Thêm câu
              </button>
            </div>
          </div>

          <div className="divide-y divide-[#f1eae1]">
            {[...questions]
              .sort((a, b) => a.number - b.number)
              .map((q) => (
                <div
                  key={q.id}
                  className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-[#f3f0ff] px-2 py-0.5 text-xs font-black text-[#5c4bc4]">
                        Câu {q.number} · {q.points}đ
                      </span>
                      <span className="truncate text-sm font-bold text-[#3b3532]">{q.textVi}</span>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-[#786d64]">
                      Đáp án: <strong className="text-[#2d7e3c]">{q.answer}</strong>
                      {q.textEn ? ` · EN: ${q.textEn}` : ''}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      onClick={() => setEditingQuestion(q)}
                      className="rounded-lg p-2 text-[#6e6258] hover:bg-[#f4eee7]"
                    >
                      <Edit3 size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteQuestionMutation({ questionId: q.id })}
                      className="rounded-lg p-2 text-[#b6646e] hover:bg-[#fff0f2]"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            {questions.length === 0 && (
              <div className="px-6 py-8 text-center text-sm text-[#8a7d71]">
                Chưa có câu hỏi nào trong đề này.
              </div>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={handleImport}
          />
        </section>
      )}
    </div>
  );
}

function ExamEditor({
  initial,
  onSave,
  onCancel,
}: {
  initial: KangarooExam;
  onSave: (exam: KangarooExam) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState<KangarooExam>(initial);
  return (
    <div className="rounded-2xl border border-[#e5dbd0] bg-white p-5 shadow-sm sm:p-7">
      <button
        type="button"
        onClick={onCancel}
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#6f6359]"
      >
        <ArrowLeft size={15} />
        Quay lại
      </button>
      <h2 className="text-xl font-black text-[#3b3532]">
        {draft.id ? 'Sửa đề thi Kangaroo' : 'Tạo đề thi Kangaroo mới'}
      </h2>
      <div className="mt-4 space-y-4">
        <div>
          <label className="mb-1 block text-sm font-bold text-[#4a4038]">Tên đề thi</label>
          <input
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            placeholder="Ví dụ: Kangaroo Benjamin Đề luyện tập 1"
            className="admin-field"
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-bold text-[#4a4038]">Năm</label>
            <input
              type="number"
              value={draft.year || ''}
              onChange={(e) => setDraft({ ...draft, year: Number(e.target.value) || undefined })}
              className="admin-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-bold text-[#4a4038]">Thời gian (phút)</label>
            <input
              type="number"
              min={1}
              value={draft.durationMinutes}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  durationMinutes: Math.max(1, Number(e.target.value) || 75),
                })
              }
              className="admin-field"
            />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-sm font-bold text-[#4a4038]">Ghi chú</label>
          <input
            value={draft.description || ''}
            onChange={(e) => setDraft({ ...draft, description: e.target.value })}
            className="admin-field"
          />
        </div>
      </div>
      <div className="mt-6 flex justify-end gap-3 border-t border-[#eee6dc] pt-5">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-[#ddd1c4] px-5 py-2.5 text-sm font-bold"
        >
          Hủy
        </button>
        <button
          type="button"
          disabled={!draft.title.trim()}
          onClick={() => onSave(draft)}
          className="btn-game px-6 py-2.5 text-sm"
        >
          <Save size={16} />
          Lưu đề thi
        </button>
      </div>
    </div>
  );
}

function QuestionEditor({
  initial,
  onSave,
  onCancel,
}: {
  initial: KangarooQuestion;
  onSave: (q: KangarooQuestion) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState<KangarooQuestion>(initial);
  const imageRef = useRef<HTMLInputElement>(null);
  const optionImageRefs = useRef<(HTMLInputElement | null)[]>([]);
  const points = getKangarooPointsForNumber(draft.number);
  const optImages = draft.optionImages ?? ['', '', '', '', ''];
  const canSave =
    Boolean(draft.textVi.trim()) &&
    KANGAROO_CHOICES.every(
      (_, idx) => draft.options[idx].trim().length > 0 || Boolean(optImages[idx]?.trim())
    );

  return (
    <div className="rounded-2xl border border-[#e5dbd0] bg-white p-5 shadow-sm sm:p-7">
      <button
        type="button"
        onClick={onCancel}
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#6f6359]"
      >
        <ArrowLeft size={15} />
        Quay lại
      </button>
      <h2 className="text-xl font-black text-[#3b3532]">
        Câu {draft.number} · {points} điểm (sai −{points / 4})
      </h2>
      <div className="mt-4 space-y-4">
        <div className="grid gap-4 sm:grid-cols-[140px_1fr]">
          <div>
            <label className="mb-1 block text-sm font-bold text-[#4a4038]">Số câu (1–30)</label>
            <input
              type="number"
              min={1}
              max={30}
              value={draft.number}
              onChange={(e) => {
                const n = Math.min(30, Math.max(1, Number(e.target.value) || 1));
                setDraft({ ...draft, number: n, points: getKangarooPointsForNumber(n) });
              }}
              className="admin-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-bold text-[#4a4038]">Đáp án đúng</label>
            <div className="flex gap-2">
              {KANGAROO_CHOICES.map((letter) => (
                <button
                  key={letter}
                  type="button"
                  onClick={() => setDraft({ ...draft, answer: letter })}
                  className={`flex-1 rounded-xl border-2 py-2.5 font-game text-sm font-black ${
                    draft.answer === letter
                      ? 'border-[#5c4bc4] bg-[#f3f0ff] text-[#5c4bc4]'
                      : 'border-[#e2d8cc] bg-white text-[#5e5248]'
                  }`}
                >
                  {letter}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-bold text-[#4a4038]">Câu hỏi (Tiếng Việt)</label>
          <textarea
            rows={2}
            value={draft.textVi}
            onChange={(e) => setDraft({ ...draft, textVi: e.target.value })}
            className="admin-field"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-bold text-[#4a4038]">
            Câu hỏi (Tiếng Anh — không bắt buộc)
          </label>
          <textarea
            rows={2}
            value={draft.textEn || ''}
            onChange={(e) => setDraft({ ...draft, textEn: e.target.value })}
            className="admin-field"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-bold text-[#4a4038]">Hình minh họa</label>
          <div className="flex gap-2">
            <input
              value={draft.image || ''}
              onChange={(e) => setDraft({ ...draft, image: e.target.value })}
              placeholder="URL ảnh hoặc tải lên..."
              className="admin-field flex-1"
            />
            <button
              type="button"
              onClick={() => imageRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#ddd1c4] px-3.5 text-xs font-bold"
            >
              <ImageIcon size={15} />
              Tải ảnh
            </button>
            <input
              ref={imageRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => setDraft({ ...draft, image: String(reader.result || '') });
                reader.readAsDataURL(file);
                e.target.value = '';
              }}
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {KANGAROO_CHOICES.map((letter, idx) => {
            const imgVal = optImages[idx] || '';
            const setOptionImage = (val: string) => {
              const next = [...optImages] as [string, string, string, string, string];
              next[idx] = val;
              setDraft({ ...draft, optionImages: next });
            };
            return (
              <div
                key={letter}
                className="space-y-2 rounded-xl border border-[#e5dbd0] bg-[#faf7f2] p-3"
              >
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black text-[#4a4038]">Lựa chọn {letter}</label>
                  <button
                    type="button"
                    onClick={() => optionImageRefs.current[idx]?.click()}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#ddd1c4] bg-white px-2 py-1 text-[11px] font-bold text-[#5c4bc4] hover:bg-[#f4f1ff]"
                  >
                    <ImageIcon size={12} />
                    Tải ảnh
                  </button>
                  <input
                    ref={(el) => {
                      optionImageRefs.current[idx] = el;
                    }}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => setOptionImage(String(reader.result || ''));
                      reader.readAsDataURL(file);
                      e.target.value = '';
                    }}
                  />
                </div>
                <input
                  value={draft.options[idx]}
                  onChange={(e) => {
                    const next = [...draft.options] as [string, string, string, string, string];
                    next[idx] = e.target.value;
                    setDraft({ ...draft, options: next });
                  }}
                  placeholder={imgVal ? 'Nhãn (không bắt buộc)' : `Nội dung lựa chọn ${letter}`}
                  className="admin-field py-2 text-sm"
                />
                {imgVal && (
                  <div className="flex items-center gap-2">
                    <img
                      src={imgVal}
                      alt={`Ảnh lựa chọn ${letter}`}
                      className="h-14 max-w-[140px] rounded-lg border border-[#e0d4c6] bg-white object-contain p-0.5"
                    />
                    <button
                      type="button"
                      onClick={() => setOptionImage('')}
                      className="text-[11px] font-bold text-[#b44351] hover:underline"
                    >
                      Xóa ảnh
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-6 flex justify-end gap-3 border-t border-[#eee6dc] pt-5">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-[#ddd1c4] px-5 py-2.5 text-sm font-bold"
        >
          Hủy
        </button>
        <button
          type="button"
          disabled={!canSave}
          onClick={() => onSave(draft)}
          className="btn-game px-6 py-2.5 text-sm"
        >
          <Save size={16} />
          Lưu câu hỏi
        </button>
      </div>
    </div>
  );
}
