import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Copy, Edit3, FileText, Quote } from 'lucide-react';
import { ORIGINAL_SOURCE_ID, ORIGINAL_SOURCE_LABEL } from '../../config/examples.ts';
import { buildSourceSegments } from '../../lib/highlighter.ts';
import type { ClientReply, RequirementItem, VagueFinding } from '../../types/brief.ts';

interface HighlightedSourceProps {
  rawRequest: string;
  replies: ClientReply[];
  requirements: RequirementItem[];
  vagueFindings: VagueFinding[];
  focusedRequirementId: string | null;
  onFocusRequirement: (requirementId: string | null) => void;
  onEditRawRequest: () => void;
  onCopyText: (text: string, label: string) => void;
}

export function HighlightedSource({
  rawRequest,
  replies,
  requirements,
  vagueFindings,
  focusedRequirementId,
  onFocusRequirement,
  onEditRawRequest,
  onCopyText,
}: HighlightedSourceProps) {
  const [selectedSourceId, setSelectedSourceId] = useState<string>(ORIGINAL_SOURCE_ID);

  const activeSource = useMemo(() => {
    if (selectedSourceId !== ORIGINAL_SOURCE_ID) {
      const reply = replies.find((r) => r.id === selectedSourceId);
      if (reply) {
        return { id: reply.id, label: reply.label, text: reply.text, isOriginal: false };
      }
    }
    return {
      id: ORIGINAL_SOURCE_ID,
      label: ORIGINAL_SOURCE_LABEL,
      text: rawRequest,
      isOriginal: true,
    };
  }, [rawRequest, replies, selectedSourceId]);

  const scopedRequirements = useMemo(
    () =>
      requirements.filter((r) =>
        activeSource.isOriginal
          ? !r.sourceId || r.sourceId === ORIGINAL_SOURCE_ID
          : r.sourceId === activeSource.id
      ),
    [requirements, activeSource]
  );

  const scopedVague = useMemo(
    () =>
      vagueFindings.filter((v) =>
        activeSource.isOriginal
          ? !v.sourceId || v.sourceId === ORIGINAL_SOURCE_ID
          : v.sourceId === activeSource.id
      ),
    [vagueFindings, activeSource]
  );

  const segments = useMemo(
    () => buildSourceSegments(activeSource.text, scopedRequirements, scopedVague),
    [activeSource.text, scopedRequirements, scopedVague]
  );

  return (
    <aside className="space-y-4 lg:sticky lg:top-24">
      <div className="br-source-rail rounded-[18px] p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#59808e]">
              Source material
            </span>
            <h3 className="mt-1 flex items-center gap-2 text-lg font-bold text-ink">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[#e3f7f5] to-[#e9edff] text-[#566ec5]">
                <FileText className="h-4 w-4" aria-hidden="true" />
              </span>
              Client wording
            </h3>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onCopyText(activeSource.text, activeSource.label.toLowerCase())}
              title={`Copy ${activeSource.label}`}
              className="btn-press inline-flex items-center gap-1 rounded-lg border border-[#d6e5e8] bg-white px-2.5 py-1 text-xs font-semibold text-[#2c5363] hover:bg-[#f1f8fa]"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              Copy
            </button>
            {activeSource.isOriginal && (
              <button
                type="button"
                onClick={onEditRawRequest}
                className="btn-press inline-flex items-center gap-1 rounded-lg border border-[#c8dce2] bg-white px-2.5 py-1 text-xs font-semibold text-ocean hover:bg-[#f1f8fa]"
              >
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                Edit
              </button>
            )}
          </div>
        </div>

        {replies.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedSourceId(ORIGINAL_SOURCE_ID)}
              className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors ${
                activeSource.isOriginal
                  ? 'br-tab-active'
                  : 'bg-white/80 text-[#46616e] hover:bg-white'
              }`}
            >
              Original
            </button>
            {replies.map((reply) => {
              const selected = !activeSource.isOriginal && activeSource.id === reply.id;
              return (
                <button
                  key={reply.id}
                  type="button"
                  onClick={() => setSelectedSourceId(reply.id)}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors ${
                    selected
                      ? 'br-tab-active'
                      : 'bg-white/80 text-[#46616e] hover:bg-white'
                  }`}
                >
                  {reply.label}
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-3 whitespace-pre-wrap break-words rounded-xl border border-[#d6e5e8] bg-white p-4 text-[14.5px] leading-relaxed text-ink shadow-sm">
          {segments.map((seg) => {
            const isFocused =
              focusedRequirementId !== null &&
              seg.requirementIds.includes(focusedRequirementId);

            if (seg.kind === 'plain') {
              return <span key={`${seg.start}-${seg.end}`}>{seg.text}</span>;
            }

            const baseClasses =
              seg.kind === 'confirmed'
                ? 'bg-[#e5f7ee] text-[#216449] decoration-[#41a995] underline decoration-2 underline-offset-2'
                : seg.kind === 'vague'
                  ? 'bg-[#fff0c8] text-[#8b5c13] font-semibold underline decoration-dashed decoration-[#d18c1a] underline-offset-2'
                  : 'bg-[#fff6e2] text-[#8b5c13] decoration-[#d9a84e] underline decoration-1 underline-offset-2';

            const focusRing = isFocused
              ? 'ring-2 ring-[#4968c8] ring-offset-1 rounded-[3px]'
              : 'rounded-[3px]';

            const title =
              seg.vagueFinding !== null
                ? `Fuzzy word "${seg.vagueFinding.quote}": ${seg.vagueFinding.reason}`
                : seg.kind === 'confirmed'
                  ? 'Exact client words backing a Confirmed item'
                  : 'Words linked to an item that needs clarity';

            const primaryReqId = seg.requirementIds[0] ?? null;

            return (
              <mark
                key={`${seg.start}-${seg.end}`}
                title={title}
                onClick={() => {
                  if (primaryReqId) {
                    onFocusRequirement(isFocused ? null : primaryReqId);
                  }
                }}
                className={`px-0.5 transition-all ${baseClasses} ${focusRing} ${
                  primaryReqId ? 'cursor-pointer hover:brightness-95' : ''
                }`}
              >
                {seg.text}
              </mark>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] font-semibold text-[#4d727f]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#e5f7ee] ring-1 ring-[#41a995]" />
            Confirmed
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#fff6e2] ring-1 ring-[#d9a84e]" />
            Needs clarity
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#fff0c8] ring-1 ring-[#d18c1a]" />
            Fuzzy word
          </span>
        </div>

        <div className="mt-3 flex items-start gap-2 text-[11px] leading-relaxed text-[#4d727f]">
          <Quote className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <p>Tap any highlighted phrase to jump right to its matching requirement note.</p>
        </div>
      </div>

      {/* Fuzzy Words Card */}
      <div className="rounded-2xl border border-[#dbe8ec] bg-white p-4 shadow-soft">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#fff5e3] text-[#a56818]">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-sm font-bold leading-tight text-ink">
                Fuzzy Words Spotted
              </h3>
              <p className="text-[11px] text-[#71828b]">
                Words that mean different things to different people
              </p>
            </div>
          </div>
          <span className="rounded-full bg-[#fff5e3] px-2.5 py-0.5 text-xs font-bold text-[#8b5c13]">
            {scopedVague.length}
          </span>
        </div>

        {scopedVague.length === 0 ? (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#c8e9d8] bg-[#e5f7ee]/70 p-3 text-xs text-[#216449]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>
              Looking clean! No common fuzzy words spotted in {activeSource.label}. Give it
              one quick read yourself just in case.
            </p>
          </div>
        ) : (
          <ul className="mt-3 space-y-2.5">
            {scopedVague.map((finding, idx) => (
              <li
                key={finding.id}
                className={`animate-rise-in stagger-${Math.min(idx + 1, 10)} rounded-xl border border-[#f0dfb8] border-l-4 border-l-[#e0a53e] bg-[#fffaf0] p-3 text-xs transition-transform duration-200 hover:translate-x-0.5`}
              >
                <p className="font-bold text-[#8b5c13]">&ldquo;{finding.quote}&rdquo;</p>
                <p className="mt-1 leading-relaxed text-[#5c4a26]">{finding.reason}</p>
                <p className="mt-1.5 rounded-lg border border-[#e7eff2] bg-white px-2.5 py-1.5 text-[#345966]">
                  <strong className="font-semibold text-[#25627b]">Better to ask:</strong>{' '}
                  {finding.suggestion}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
