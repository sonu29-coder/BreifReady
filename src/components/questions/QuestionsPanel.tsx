import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Edit3,
  Lightbulb,
  MessageSquarePlus,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { ClientQuestion, QuestionPriority } from '../../types/brief.ts';

interface QuestionsPanelProps {
  questions: ClientQuestion[];
  onToggleIncluded: (id: string) => void;
  onSetAllIncluded: (included: boolean) => void;
  onUpdateQuestion: (
    id: string,
    updates: { question: string; whyWeAsk: string; priority: QuestionPriority }
  ) => void;
  onAddCustomQuestion: (
    questionText: string,
    whyWeAsk: string,
    priority: QuestionPriority
  ) => void;
  onDeleteQuestion: (id: string) => void;
  onLogAnswer: (answerText: string) => void;
  onCopySelected: () => void;
  onNextStep: () => void;
}

const PRIORITY_STYLES: Record<QuestionPriority, string> = {
  HIGH: 'bg-[#fff0ed] text-[#a54845]',
  MEDIUM: 'bg-[#fff4dd] text-[#986719]',
  LOW: 'bg-[#eef0ff] text-[#5966a8]',
};

const PRIORITY_HELPER: Record<QuestionPriority, string> = {
  HIGH: 'Ask first',
  MEDIUM: 'Important',
  LOW: 'Good to know',
};

export function QuestionsPanel({
  questions,
  onToggleIncluded,
  onSetAllIncluded,
  onUpdateQuestion,
  onAddCustomQuestion,
  onDeleteQuestion,
  onLogAnswer,
  onCopySelected,
  onNextStep,
}: QuestionsPanelProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [answeringId, setAnsweringId] = useState<string | null>(null);
  const [answerDraft, setAnswerDraft] = useState('');
  const [draftQ, setDraftQ] = useState('');
  const [draftWhy, setDraftWhy] = useState('');
  const [draftPriority, setDraftPriority] = useState<QuestionPriority>('HIGH');

  const [adding, setAdding] = useState(false);
  const [newQ, setNewQ] = useState('');
  const [newWhy, setNewWhy] = useState('');
  const [newPriority, setNewPriority] = useState<QuestionPriority>('MEDIUM');

  const selectedCount = questions.filter((q) => q.included).length;
  const allSelected = questions.length > 0 && selectedCount === questions.length;

  const beginEdit = (q: ClientQuestion) => {
    setEditingId(q.id);
    setDraftQ(q.question);
    setDraftWhy(q.whyWeAsk);
    setDraftPriority(q.priority);
  };

  const handleSaveEdit = (id: string) => {
    if (!draftQ.trim()) return;
    onUpdateQuestion(id, {
      question: draftQ,
      whyWeAsk: draftWhy,
      priority: draftPriority,
    });
    setEditingId(null);
  };

  const handleAddSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!newQ.trim()) return;
    onAddCustomQuestion(newQ, newWhy, newPriority);
    setNewQ('');
    setNewWhy('');
    setNewPriority('MEDIUM');
    setAdding(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-[17px] font-bold tracking-tight text-ink">
            Questions for the client
          </h3>
          <p className="text-xs text-[#71828b]">
            Prioritised by how much the answer affects scope &mdash; start with{' '}
            <strong className="text-[#a54845]">Ask first</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {questions.length > 0 && (
            <button
              type="button"
              onClick={() => onSetAllIncluded(!allSelected)}
              className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#2b6379] hover:bg-white"
            >
              {allSelected ? 'Uncheck all' : 'Check all'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setAdding((v) => !v)}
            className="btn-press inline-flex items-center gap-1 rounded-xl border border-[#d2e1e5] bg-white px-3 py-1.5 text-xs font-bold text-[#2c5363] hover:bg-[#f1f8fa]"
          >
            <Plus className="h-3.5 w-3.5 text-[#526bc8]" aria-hidden="true" />
            Add my own
          </button>
          <button
            type="button"
            disabled={selectedCount === 0}
            onClick={onCopySelected}
            className="br-primary-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            Copy ({selectedCount})
          </button>
        </div>
      </div>

      {adding && (
        <form
          onSubmit={handleAddSubmit}
          className="animate-scale-in space-y-3 rounded-2xl border border-[#c9d9f2] bg-white p-4 shadow-soft"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-ink">Write your own question</h4>
            <button
              type="button"
              onClick={() => setAdding(false)}
              className="rounded-md p-1 text-slate-400 hover:bg-[#f1f8fa] hover:text-ink"
              aria-label="Close add question form"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div>
            <label htmlFor="new-q-priority" className="block text-xs font-bold text-[#456473]">
              How important is it?
            </label>
            <select
              id="new-q-priority"
              value={newPriority}
              onChange={(e) => setNewPriority(e.target.value as QuestionPriority)}
              className="mt-1 rounded-lg border border-[#ccdfe5] bg-white px-3 py-1.5 text-sm text-ink"
            >
              <option value="HIGH">Ask first (High)</option>
              <option value="MEDIUM">Important (Medium)</option>
              <option value="LOW">Good to know (Low)</option>
            </select>
          </div>

          <div>
            <label htmlFor="new-q-text" className="block text-xs font-bold text-[#456473]">
              Your question <span className="text-coral">*</span>
            </label>
            <textarea
              id="new-q-text"
              rows={2}
              value={newQ}
              onChange={(e) => setNewQ(e.target.value)}
              placeholder="Write something short and friendly for your client..."
              className="mt-1 w-full rounded-lg border border-[#ccdfe5] bg-white px-3 py-2 text-sm text-ink placeholder:text-[#8a9ca5]"
            />
          </div>

          <div>
            <label htmlFor="new-q-why" className="block text-xs font-bold text-[#456473]">
              Why it helps <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="new-q-why"
              type="text"
              value={newWhy}
              onChange={(e) => setNewWhy(e.target.value)}
              placeholder="Helps your client see why you're asking..."
              className="mt-1 w-full rounded-lg border border-[#ccdfe5] bg-white px-3 py-2 text-sm text-ink placeholder:text-[#8a9ca5]"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAdding(false)}
              className="rounded-lg border border-[#d2e1e5] bg-white px-3 py-1.5 text-xs font-semibold text-[#2c5363]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!newQ.trim()}
              className="br-primary-btn rounded-lg px-3.5 py-1.5 text-xs font-bold"
            >
              Add question
            </button>
          </div>
        </form>
      )}

      {questions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#cadde2] bg-[#f7fbfc] p-10 text-center text-sm text-[#75868d]">
          Everything looks covered! You can still tap{' '}
          <strong className="text-ink">Add my own</strong> to ask anything extra.
        </div>
      ) : (
        <ul className="space-y-3">
          {questions.map((q, idx) => {
            const isEditing = editingId === q.id;

            return (
              <li
                key={q.id}
                className={`animate-rise-in stagger-${Math.min(idx + 1, 10)} card-hover rounded-[14px] border p-4 ${
                  q.included
                    ? 'border-[#e0e9ec] bg-gradient-to-br from-white to-[#f9fbff] hover:border-[#c9d9f2]'
                    : 'border-[#e6eef0] bg-[#f6f9fa] opacity-65'
                }`}
              >
                {!isEditing ? (
                  <div className="flex items-start gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-gradient-to-br from-[#e7f4f5] to-[#ecebff] text-[11px] font-extrabold text-[#5169bd]">
                      {String(idx + 1).padStart(2, '0')}
                    </span>

                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <input
                            id={`include-${q.id}`}
                            type="checkbox"
                            checked={q.included}
                            onChange={() => onToggleIncluded(q.id)}
                            aria-label={`Include question: ${q.question}`}
                            className="h-4 w-4 rounded border-[#b8cdd3] accent-[#456bc5]"
                          />
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${PRIORITY_STYLES[q.priority]}`}
                          >
                            {PRIORITY_HELPER[q.priority]}
                          </span>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setAnsweringId(answeringId === q.id ? null : q.id);
                              setAnswerDraft('');
                            }}
                            className="btn-press inline-flex items-center gap-1 rounded-lg border border-[#d2e1e5] bg-white px-2 py-1 text-[11px] font-semibold text-[#2c5363] hover:bg-[#f1f8fa]"
                            title="Log the client's answer directly into this brief"
                          >
                            <MessageSquarePlus className="h-3 w-3 text-[#41a995]" aria-hidden="true" />
                            Log answer
                          </button>
                          <button
                            type="button"
                            onClick={() => beginEdit(q)}
                            className="rounded-md p-1.5 text-[#7c9099] hover:bg-[#edf6f8] hover:text-ink"
                            aria-label="Edit question"
                          >
                            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteQuestion(q.id)}
                            className="rounded-md p-1.5 text-[#7c9099] hover:bg-[#fff0ed] hover:text-[#9f5149]"
                            aria-label="Delete question"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <h4 className="text-[14.5px] font-semibold leading-relaxed text-ink">
                        {q.question}
                      </h4>

                      <div className="flex items-start gap-2 rounded-xl bg-gradient-to-r from-[#edf9fb] to-[#f2f1ff] px-3 py-2 text-xs text-[#4d626c]">
                        <Lightbulb
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#526bc8]"
                          aria-hidden="true"
                        />
                        <p className="leading-relaxed">
                          <strong className="font-semibold text-[#345966]">Why we ask:</strong>{' '}
                          {q.whyWeAsk}
                        </p>
                      </div>

                      {answeringId === q.id && (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (!answerDraft.trim()) return;
                            onLogAnswer(answerDraft.trim());
                            setAnswerDraft('');
                            setAnsweringId(null);
                          }}
                          className="animate-scale-in mt-2 space-y-2 rounded-xl border border-[#c8e9d8] bg-[#f0fcf6] p-3"
                        >
                          <label
                            htmlFor={`ans-${q.id}`}
                            className="block text-[11px] font-bold text-[#216449]"
                          >
                            Paste the client&apos;s exact answer (saved as a reply to this brief):
                          </label>
                          <textarea
                            id={`ans-${q.id}`}
                            rows={2}
                            value={answerDraft}
                            onChange={(e) => setAnswerDraft(e.target.value)}
                            placeholder="e.g. Launch deadline is 20 March 2027 and budget is $2,000."
                            className="w-full rounded-lg border border-[#cbe9d8] bg-white px-3 py-1.5 text-xs text-ink placeholder:text-[#8a9ca5]"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setAnsweringId(null);
                                setAnswerDraft('');
                              }}
                              className="rounded-lg border border-[#d2e1e5] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#46616e]"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={!answerDraft.trim()}
                              className="rounded-lg bg-[#21705b] px-3 py-1 text-[11px] font-bold text-white hover:bg-[#195948] disabled:opacity-45"
                            >
                              Save answer to brief
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 rounded-xl border border-[#d8e8ed] bg-[#f6fbfc] p-3.5">
                    <div>
                      <label htmlFor={`edit-p-${q.id}`} className="block text-xs font-bold text-[#456473]">
                        Priority
                      </label>
                      <select
                        id={`edit-p-${q.id}`}
                        value={draftPriority}
                        onChange={(e) => setDraftPriority(e.target.value as QuestionPriority)}
                        className="mt-1 rounded-lg border border-[#ccdfe5] bg-white px-3 py-1.5 text-sm text-ink"
                      >
                        <option value="HIGH">Ask first (High)</option>
                        <option value="MEDIUM">Important (Medium)</option>
                        <option value="LOW">Good to know (Low)</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor={`edit-q-${q.id}`} className="block text-xs font-bold text-[#456473]">
                        Question
                      </label>
                      <textarea
                        id={`edit-q-${q.id}`}
                        rows={2}
                        value={draftQ}
                        onChange={(e) => setDraftQ(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-[#ccdfe5] bg-white px-3 py-2 text-sm text-ink"
                      />
                    </div>
                    <div>
                      <label htmlFor={`edit-why-${q.id}`} className="block text-xs font-bold text-[#456473]">
                        Why we ask
                      </label>
                      <input
                        id={`edit-why-${q.id}`}
                        type="text"
                        value={draftWhy}
                        onChange={(e) => setDraftWhy(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-[#ccdfe5] bg-white px-3 py-2 text-sm text-ink"
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#d2e1e5] bg-white px-3 py-1.5 text-xs font-semibold text-[#2c5363]"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={!draftQ.trim()}
                        onClick={() => handleSaveEdit(q.id)}
                        className="br-primary-btn inline-flex items-center gap-1 rounded-lg px-3.5 py-1.5 text-xs font-bold"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Save
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex justify-end pt-2">
        <button
          type="button"
          onClick={onNextStep}
          className="br-primary-btn group inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold sm:text-sm"
        >
          <span>Next: Add client reply</span>
          <ArrowRight
            className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
            aria-hidden="true"
          />
        </button>
      </div>
    </div>
  );
}
