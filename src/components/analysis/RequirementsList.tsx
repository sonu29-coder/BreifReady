import { useState } from 'react';
import { ArrowRight, Check, Edit3, FileCheck2, Quote, ShieldCheck, X } from 'lucide-react';
import { TO_BE_CONFIRMED } from '../../config/examples.ts';
import type {
  RequirementUpdatePayload,
  RequirementUpdateResult,
} from '../../state/useBriefStore.ts';
import type {
  ContradictionAlert,
  RequirementItem,
  RequirementStatus,
} from '../../types/brief.ts';
import { StatusBadge } from '../ui/StatusBadge.tsx';
import { ContradictionAlerts } from './ContradictionAlerts.tsx';

type StatusFilter = 'ALL' | RequirementStatus;

interface RequirementsListProps {
  requirements: RequirementItem[];
  contradictions: ContradictionAlert[];
  focusedRequirementId: string | null;
  onFocusRequirement: (requirementId: string | null) => void;
  onToggleContradictionResolved: (id: string) => void;
  onUpdateRequirement: (
    requirementId: string,
    payload: RequirementUpdatePayload
  ) => RequirementUpdateResult;
  onNextStep: () => void;
}

export function RequirementsList({
  requirements,
  contradictions,
  focusedRequirementId,
  onFocusRequirement,
  onToggleContradictionResolved,
  onUpdateRequirement,
  onNextStep,
}: RequirementsListProps) {
  const [filter, setFilter] = useState<StatusFilter>('ALL');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftStatement, setDraftStatement] = useState('');
  const [draftStatus, setDraftStatus] = useState<RequirementStatus>('UNCLEAR');
  const [draftQuote, setDraftQuote] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const counts = {
    ALL: requirements.length,
    CONFIRMED: requirements.filter((r) => r.status === 'CONFIRMED').length,
    UNCLEAR: requirements.filter((r) => r.status === 'UNCLEAR').length,
    MISSING: requirements.filter((r) => r.status === 'MISSING').length,
  };

  const visible =
    filter === 'ALL'
      ? requirements
      : requirements.filter((item) => item.status === filter);

  const beginEdit = (item: RequirementItem) => {
    setEditingId(item.id);
    setDraftStatement(item.statement);
    setDraftStatus(item.status);
    setDraftQuote(item.sourceQuote ?? '');
    setEditError(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditError(null);
  };

  const saveEdit = (requirementId: string) => {
    const result = onUpdateRequirement(requirementId, {
      statement: draftStatement,
      status: draftStatus,
      sourceQuote: draftQuote,
    });

    if (!result.ok) {
      setEditError(result.error ?? 'Could not save this update.');
      return;
    }

    setEditingId(null);
    setEditError(null);
  };

  const filterButtons: { id: StatusFilter; label: string }[] = [
    { id: 'ALL', label: `All (${counts.ALL})` },
    { id: 'CONFIRMED', label: `Confirmed (${counts.CONFIRMED})` },
    { id: 'UNCLEAR', label: `Needs clarity (${counts.UNCLEAR})` },
    { id: 'MISSING', label: `Missing (${counts.MISSING})` },
  ];

  return (
    <div className="space-y-4">
      <ContradictionAlerts
        contradictions={contradictions}
        onToggleResolved={onToggleContradictionResolved}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-[17px] font-bold tracking-tight text-ink">
            What the request supports
          </h3>
          <p className="text-xs text-[#71828b]">
            Only explicit, quote-backed wording can be <strong className="text-[#216449]">Confirmed</strong>.
          </p>
        </div>

        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Filter notes"
        >
          {filterButtons.map((btn) => {
            const active = filter === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(btn.id)}
                className={`btn-press rounded-full px-3 py-1 text-xs font-semibold ${
                  active
                    ? 'bg-[#1d5971] text-white shadow-sm'
                    : 'border border-[#d8e8ed] bg-[#f6fbfc] text-[#46616e] hover:bg-white'
                }`}
              >
                {btn.label}
              </button>
            );
          })}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="animate-fade-in rounded-2xl border border-dashed border-[#cadde2] bg-[#f7fbfc] p-10 text-center text-sm text-[#75868d]">
          Nothing here right now — try tapping <strong className="text-ink">All</strong>.
        </div>
      ) : (
        <ul key={filter} className="space-y-3">
          {visible.map((item, idx) => {
            const isEditing = editingId === item.id;
            const isFocused = focusedRequirementId === item.id;
            const hasHighlight = item.status !== 'MISSING' && item.quoteVerified;

            return (
              <li
                key={item.id}
                className={`animate-rise-in stagger-${Math.min(idx + 1, 10)} card-hover rounded-[14px] border bg-gradient-to-br from-white to-[#f9fbff] p-4 ${
                  isFocused
                    ? 'animate-highlight-pulse border-[#5274d3] ring-2 ring-[#83d8e5]/60'
                    : 'border-[#e0e9ec] hover:border-[#c9d9f2]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[#e6f8f4] to-[#eaf0ff] text-[#5372c4]">
                      <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (hasHighlight) {
                          onFocusRequirement(isFocused ? null : item.id);
                        }
                      }}
                      className={`text-left text-sm font-bold text-ink ${
                        hasHighlight
                          ? 'underline-offset-2 hover:text-blueberry hover:underline'
                          : 'cursor-default'
                      }`}
                    >
                      {item.label}
                    </button>
                    <StatusBadge status={item.status} compact />
                    {item.isManuallyEdited && (
                      <span className="rounded-full bg-[#eef0ff] px-2 py-0.5 text-[10px] font-bold text-[#5966a8]">
                        Edited by you
                      </span>
                    )}
                  </div>

                  {!isEditing && (
                    <button
                      type="button"
                      onClick={() => beginEdit(item)}
                      className="btn-press inline-flex items-center gap-1 rounded-lg border border-[#d2e1e5] bg-white px-2.5 py-1 text-xs font-semibold text-[#2c5363] hover:bg-[#f1f8fa]"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit
                    </button>
                  )}
                </div>

                {!isEditing ? (
                  <div className="mt-3 space-y-2.5">
                    <p
                      className={`text-sm leading-relaxed ${
                        item.status === 'MISSING'
                          ? 'font-medium text-[#99473e]'
                          : 'text-[#384f5c]'
                      }`}
                    >
                      {item.statement}
                    </p>

                    {item.sourceQuote ? (
                      <blockquote className="br-evidence-quote flex items-start gap-2 rounded-r-[10px] px-3 py-2.5 text-xs text-[#345966]">
                        {item.quoteVerified ? (
                          <ShieldCheck
                            className="mt-0.5 h-4 w-4 shrink-0 text-[#41a995]"
                            aria-hidden="true"
                          />
                        ) : (
                          <Quote
                            className="mt-0.5 h-4 w-4 shrink-0 text-[#916219]"
                            aria-hidden="true"
                          />
                        )}
                        <div className="min-w-0">
                          <span className="font-bold">
                            {item.quoteVerified
                              ? `Exact quote${item.sourceLabel ? ` (${item.sourceLabel})` : ''}: `
                              : 'Not matched yet: '}
                          </span>
                          <span className="italic">&ldquo;{item.sourceQuote}&rdquo;</span>
                        </div>
                      </blockquote>
                    ) : (
                      <p className="text-xs font-medium text-[#8b5c13]">
                        No client wording supplied &middot; {TO_BE_CONFIRMED}
                      </p>
                    )}

                    {item.validationNote && item.status !== 'CONFIRMED' && (
                      <p className="text-[11px] text-[#7d6b43]">{item.validationNote}</p>
                    )}
                  </div>
                ) : (
                  <div className="animate-rise-in mt-3 space-y-3 rounded-xl border border-[#d8e8ed] bg-[#f6fbfc] p-3.5">
                    <div>
                      <label
                        htmlFor={`status-${item.id}`}
                        className="block text-xs font-bold text-[#456473]"
                      >
                        Status
                      </label>
                      <select
                        id={`status-${item.id}`}
                        value={draftStatus}
                        onChange={(e) => {
                          setDraftStatus(e.target.value as RequirementStatus);
                          setEditError(null);
                        }}
                        className="mt-1 w-full rounded-lg border border-[#ccdfe5] bg-white px-3 py-1.5 text-sm text-ink sm:w-64"
                      >
                        <option value="CONFIRMED">Confirmed (needs exact quote)</option>
                        <option value="UNCLEAR">Needs clarity (To Be Confirmed)</option>
                        <option value="MISSING">Not mentioned (To Be Confirmed)</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor={`stmt-${item.id}`}
                        className="block text-xs font-bold text-[#456473]"
                      >
                        Your note
                      </label>
                      <textarea
                        id={`stmt-${item.id}`}
                        rows={2}
                        value={draftStatement}
                        onChange={(e) => setDraftStatement(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-[#ccdfe5] bg-white px-3 py-1.5 text-sm text-ink"
                      />
                    </div>

                    {draftStatus !== 'MISSING' && (
                      <div>
                        <label
                          htmlFor={`quote-${item.id}`}
                          className="block text-xs font-bold text-[#456473]"
                        >
                          Exact words from your client{' '}
                          {draftStatus === 'CONFIRMED' && (
                            <span className="text-coral">*</span>
                          )}
                        </label>
                        <input
                          id={`quote-${item.id}`}
                          type="text"
                          value={draftQuote}
                          onChange={(e) => {
                            setDraftQuote(e.target.value);
                            setEditError(null);
                          }}
                          placeholder="Copy the exact phrase from Client wording"
                          className="mt-1 w-full rounded-lg border border-[#ccdfe5] bg-white px-3 py-1.5 text-sm text-ink placeholder:text-[#8a9ca5]"
                        />
                        <p className="mt-1 text-[11px] text-[#71828b]">
                          Must match word-for-word so nothing gets guessed.
                        </p>
                      </div>
                    )}

                    {editError && (
                      <p
                        role="alert"
                        className="rounded-lg border border-[#f0d2cb] bg-[#fff0eb] px-3 py-2 text-xs font-semibold text-[#99473e]"
                      >
                        {editError}
                      </p>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={cancelEdit}
                        className="btn-press inline-flex items-center gap-1 rounded-lg border border-[#d2e1e5] bg-white px-3 py-1.5 text-xs font-semibold text-[#2c5363]"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => saveEdit(item.id)}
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
          <span>Next: Pick questions to ask</span>
          <ArrowRight
            className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
            aria-hidden="true"
          />
        </button>
      </div>
    </div>
  );
}
