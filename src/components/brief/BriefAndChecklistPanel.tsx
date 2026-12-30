import { useState, type FormEvent } from 'react';
import { ArrowRight, CheckCircle2, ChevronDown, HelpCircle, History, Plus, Trash2 } from 'lucide-react';
import { TO_BE_CONFIRMED } from '../../config/examples.ts';
import type { BriefProject } from '../../types/brief.ts';
import { StatusBadge } from '../ui/StatusBadge.tsx';

interface BriefAndChecklistPanelProps {
  brief: BriefProject;
  onUpdateTitle: (title: string) => void;
  onUpdateSummary: (summary: string) => void;
  onToggleChecklist: (id: string) => void;
  onUpdateChecklistLabel: (id: string, label: string) => void;
  onAddChecklistItem: (label: string) => void;
  onDeleteChecklistItem: (id: string) => void;
  onNextStep: () => void;
}

export function BriefAndChecklistPanel({
  brief,
  onUpdateTitle,
  onUpdateSummary,
  onToggleChecklist,
  onUpdateChecklistLabel,
  onAddChecklistItem,
  onDeleteChecklistItem,
  onNextStep,
}: BriefAndChecklistPanelProps) {
  const [newItemLabel, setNewItemLabel] = useState('');

  const confirmed = brief.requirements.filter((r) => r.status === 'CONFIRMED');
  const unresolved = brief.requirements.filter((r) => r.status !== 'CONFIRMED');
  const doneCount = brief.checklist.filter((item) => item.done).length;
  const totalCount = brief.checklist.length;
  const percentDone = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  const handleAddChecklist = (event: FormEvent) => {
    event.preventDefault();
    if (!newItemLabel.trim()) return;
    onAddChecklistItem(newItemLabel);
    setNewItemLabel('');
  };

  return (
    <div className="space-y-5">
      {/* Editable Brief Sheet */}
      <div className="rounded-2xl border border-[#e0e9ec] bg-white p-5 shadow-soft sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#59808e]">
            Project brief &middot; human review required
          </span>
          <span className="rounded-md border border-[#ead5a6] px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-[0.1em] text-[#956c26]">
            Draft
          </span>
        </div>

        <h3 className="mt-2.5 text-2xl font-bold tracking-tight text-ink">Project scope</h3>
        <p className="mt-0.5 text-xs text-[#71828b]">
          Unsupported details stay marked To Be Confirmed until verified.
        </p>

        <div className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="editable-brief-title"
              className="block text-[11px] font-bold text-[#456473]"
            >
              Project name
            </label>
            <input
              id="editable-brief-title"
              type="text"
              value={brief.title}
              onChange={(e) => onUpdateTitle(e.target.value)}
              className="mt-1.5 w-full rounded-[10px] border border-[#d8e4e8] bg-[#fbfdfe] px-3.5 py-2.5 text-sm font-semibold text-[#263f4a] focus:border-[#748de0] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#6884da]/15"
            />
          </div>

          <div>
            <label
              htmlFor="editable-brief-summary"
              className="block text-[11px] font-bold text-[#456473]"
            >
              Short summary
            </label>
            <textarea
              id="editable-brief-summary"
              rows={3}
              value={brief.summary}
              onChange={(e) => onUpdateSummary(e.target.value)}
              className="mt-1.5 w-full rounded-[10px] border border-[#d8e4e8] bg-[#fbfdfe] px-3.5 py-2.5 text-sm leading-relaxed text-[#263f4a] focus:border-[#748de0] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#6884da]/15"
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="br-summary-confirmed rounded-xl p-4">
              <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#216449]">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Confirmed ({confirmed.length})
              </h4>
              {confirmed.length === 0 ? (
                <p className="mt-2 text-xs leading-relaxed text-[#4f6974]">
                  Nothing confirmed yet. Ask the top questions first!
                </p>
              ) : (
                <ul className="mt-2.5 space-y-2 text-xs text-ink">
                  {confirmed.map((item) => (
                    <li key={item.id} className="leading-relaxed">
                      <strong>{item.label}:</strong> {item.statement}
                      {item.sourceQuote && (
                        <span className="mt-0.5 block text-[11px] italic text-[#4f6974]">
                          &ldquo;{item.sourceQuote}&rdquo;
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="br-summary-missing rounded-xl p-4">
              <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#99473e]">
                <HelpCircle className="h-4 w-4" aria-hidden="true" />
                {TO_BE_CONFIRMED} ({unresolved.length})
              </h4>
              {unresolved.length === 0 ? (
                <p className="mt-2 text-xs text-[#4f6974]">
                  Awesome — everything is confirmed!
                </p>
              ) : (
                <ul className="mt-2.5 space-y-2 text-xs text-ink">
                  {unresolved.map((item) => (
                    <li key={item.id} className="leading-relaxed">
                      <strong>{item.label}</strong>{' '}
                      <span className="text-[10px] font-bold uppercase text-[#99473e]">
                        ({item.status === 'UNCLEAR' ? 'Needs clarity' : 'Not mentioned'})
                      </span>
                      <span className="block text-[#5a6c75]">{item.statement}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Checklist Card */}
      <div className="rounded-2xl border border-[#e0e9ec] bg-white p-5 shadow-soft sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-ink">Deliverables checklist</h3>
            <p className="text-xs text-[#71828b]">
              Tick items off as you agree on them, edit wording, or add your own.
            </p>
          </div>
          <span className="rounded-full bg-[#eef0ff] px-3 py-1 text-xs font-bold text-[#5169bd]">
            {doneCount} of {totalCount} done ({percentDone}%)
          </span>
        </div>

        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#edf4f6]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#41a995] via-[#4968c8] to-[#9d81de] transition-all duration-500 ease-out"
            style={{ width: `${percentDone}%` }}
          />
        </div>

        <ul className="mt-4 space-y-2">
          {brief.checklist.map((item, idx) => (
            <li
              key={item.id}
              className={`animate-rise-in stagger-${Math.min(idx + 1, 10)} flex items-center gap-2.5 rounded-[10px] border px-3 py-2.5 transition-all ${
                item.done
                  ? 'border-[#cbe9d8] bg-[#e5f7ee]/45'
                  : 'border-[#e2ebed] bg-[#f8fbfc] hover:bg-white'
              }`}
            >
              <input
                type="checkbox"
                checked={item.done}
                onChange={() => onToggleChecklist(item.id)}
                aria-label={`Mark "${item.label}" done`}
                className="h-4 w-4 shrink-0 rounded accent-[#26768b]"
              />
              <input
                type="text"
                value={item.label}
                onChange={(e) => onUpdateChecklistLabel(item.id, e.target.value)}
                aria-label="Checklist item label"
                className={`min-w-0 flex-1 bg-transparent text-xs focus:outline-none focus:underline sm:text-sm ${
                  item.done ? 'line-through text-[#8a9ba3]' : 'text-[#3d5660]'
                }`}
              />
              <StatusBadge status={item.status} compact />
              <button
                type="button"
                onClick={() => onDeleteChecklistItem(item.id)}
                aria-label={`Remove "${item.label}"`}
                className="rounded-md p-1 text-[#8b9aa0] hover:bg-[#fff0ed] hover:text-[#9f5149]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>

        <form onSubmit={handleAddChecklist} className="mt-4 flex gap-2">
          <input
            type="text"
            value={newItemLabel}
            onChange={(e) => setNewItemLabel(e.target.value)}
            placeholder="Add another deliverable or reminder..."
            aria-label="New checklist item"
            className="min-w-0 flex-1 rounded-xl border border-[#ccdfe5] bg-[#fbfdfe] px-3.5 py-2 text-sm text-ink placeholder:text-[#8a9ca5] focus:border-[#748de0] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#6884da]/15"
          />
          <button
            type="submit"
            disabled={!newItemLabel.trim()}
            className="br-primary-btn inline-flex shrink-0 items-center gap-1 rounded-xl px-4 py-2 text-xs font-bold"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add
          </button>
        </form>
      </div>

      {/* Compact Collapsible Change History */}
      {brief.activityLog.length > 0 && (
        <details className="rounded-2xl border border-[#e0e9ec] bg-white p-4 shadow-soft sm:p-5">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-bold text-ink">
            <span className="inline-flex items-center gap-2">
              <History className="h-4 w-4 text-[#526bc8]" aria-hidden="true" />
              Change history ({brief.activityLog.length})
            </span>
            <ChevronDown className="h-4 w-4 text-[#7c9099]" aria-hidden="true" />
          </summary>
          <ul className="mt-3 space-y-2 border-t border-[#edf2f4] pt-3 text-xs">
            {brief.activityLog.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-wrap items-start justify-between gap-2 rounded-lg bg-[#f8fbfc] px-3 py-2"
              >
                <span className="text-[#384f5c]">{entry.message}</span>
                <span className="shrink-0 text-[10px] text-[#7c9099]">
                  {new Date(entry.timestamp).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="flex justify-end pt-1">
        <button
          type="button"
          onClick={onNextStep}
          className="br-primary-btn group inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold sm:text-sm"
        >
          <span>Next: Check &amp; share</span>
          <ArrowRight
            className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
            aria-hidden="true"
          />
        </button>
      </div>
    </div>
  );
}
