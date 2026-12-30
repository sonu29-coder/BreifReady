import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eye,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { SAMPLE_CLIENT_REPLY } from '../../config/examples.ts';
import { previewClientReply, type ReplyPreview } from '../../lib/replyMerger.ts';
import {
  detectSensitiveDetails,
  redactSensitiveDetails,
} from '../../lib/sensitiveDataDetector.ts';
import type { BriefProject } from '../../types/brief.ts';
import { StatusBadge } from '../ui/StatusBadge.tsx';

interface ClientReplyPanelProps {
  brief: BriefProject;
  onApplyReply: (replyText: string) => void;
  onRemoveReply: (replyId: string) => void;
  onNextStep: () => void;
}

export function ClientReplyPanel({
  brief,
  onApplyReply,
  onRemoveReply,
  onNextStep,
}: ClientReplyPanelProps) {
  const [replyText, setReplyText] = useState('');
  const [preview, setPreview] = useState<ReplyPreview | null>(null);

  const sensitiveFindings = useMemo(
    () => detectSensitiveDetails(replyText),
    [replyText]
  );

  const handlePreview = (event: FormEvent) => {
    event.preventDefault();
    if (!replyText.trim()) return;
    setPreview(previewClientReply(brief, replyText.trim()));
  };

  const handleApply = () => {
    if (!preview) return;
    onApplyReply(preview.replyText);
    setReplyText('');
    setPreview(null);
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-[17px] font-bold tracking-tight text-ink">
          Update from a client reply
        </h3>
        <p className="text-xs text-[#71828b]">
          Paste their answer below to preview updates and add it to{' '}
          <strong className="text-ink">this same brief</strong>.
        </p>
      </div>

      <form
        onSubmit={handlePreview}
        className="rounded-2xl border border-[#dbe8ec] bg-gradient-to-br from-white to-[#f4f8ff] p-5 shadow-soft"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#ddf4f0] to-[#e7eaff] text-[#526cc2]">
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </span>
            <label htmlFor="client-reply-input" className="text-sm font-bold text-ink">
              Paste Reply #{brief.replies.length + 1}
            </label>
          </div>

          <button
            type="button"
            onClick={() => {
              setReplyText(SAMPLE_CLIENT_REPLY);
              setPreview(null);
            }}
            className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-[#d2e1e5] bg-white px-3 py-1.5 text-xs font-bold text-[#2c5363] hover:bg-[#f1f8fa]"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#526bc8]" aria-hidden="true" />
            Try Sample Reply
          </button>
        </div>

        <textarea
          id="client-reply-input"
          rows={5}
          value={replyText}
          onChange={(e) => {
            setReplyText(e.target.value);
            if (preview) setPreview(null);
          }}
          placeholder="Paste what your client wrote back (pages, features, deadline, budget, photos)..."
          className="mt-3 w-full resize-y rounded-[14px] border border-[#ccdfe5] bg-[#fbfdfe] px-3.5 py-2.5 text-sm leading-relaxed text-ink placeholder:text-[#8a9ca5] focus:border-[#748de0] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#6884da]/15"
        />

        {sensitiveFindings.length > 0 && (
          <div
            role="alert"
            className="animate-rise-in mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#f0d7aa] bg-[#fff5e5] px-3 py-2 text-xs text-[#704e18]"
          >
            <span className="flex items-center gap-1.5">
              <ShieldAlert className="h-4 w-4 shrink-0 text-[#9b6a13]" aria-hidden="true" />
              <strong>Sensitive detail spotted:</strong>{' '}
              {[...new Set(sensitiveFindings.map((f) => f.label))].join(', ')}
            </span>
            <button
              type="button"
              onClick={() => {
                setReplyText(redactSensitiveDetails(replyText).redactedText);
                setPreview(null);
              }}
              className="rounded-lg border border-[#e3c287] bg-white px-2.5 py-1 text-[11px] font-bold text-[#704e18] hover:bg-[#fffaf0]"
            >
              Hide details ({sensitiveFindings.length})
            </button>
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-[#71828b]">
            Original wording and replies stay separately attributed.
          </p>
          <button
            type="submit"
            disabled={!replyText.trim()}
            className="br-primary-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            See What Changes
          </button>
        </div>
      </form>

      {preview && (
        <section className="animate-scale-in rounded-2xl border border-[#c9d9f2] bg-white p-5 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-ink">
                Here&apos;s what {preview.replyLabel} will update
              </h4>
              <p className="text-xs text-[#71828b]">
                {preview.changes.length} update(s) &bull;{' '}
                {preview.newContradictions.length} mixed message(s) &bull;{' '}
                {preview.newVagueFindings.length} fuzzy word(s)
              </p>
            </div>

            <button
              type="button"
              onClick={handleApply}
              className="btn-press inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#21705b] to-[#41a995] px-4 py-2 text-xs font-bold text-white shadow-sm hover:brightness-105"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Update My Brief
            </button>
          </div>

          {preview.changes.length === 0 ? (
            <p className="mt-3 rounded-xl border border-[#e0e9ec] bg-[#f7fbfc] p-3 text-xs text-[#627783]">
              No brand-new details were confirmed from this reply, but you can still save it
              into the conversation thread below.
            </p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {preview.changes.map((change) => (
                <li
                  key={change.category}
                  className="rounded-xl border border-[#e0e9ec] bg-[#f8fbfc] p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-ink">{change.label}</span>
                    <StatusBadge status={change.previousStatus} compact />
                    <ArrowRight className="h-3.5 w-3.5 text-[#526bc8]" aria-hidden="true" />
                    <StatusBadge status={change.nextStatus} compact />
                  </div>
                  <p className="mt-1.5 italic text-[#345966]">
                    Exact words ({preview.replyLabel}): &ldquo;{change.newQuote}&rdquo;
                  </p>
                </li>
              ))}
            </ul>
          )}

          {preview.newContradictions.length > 0 && (
            <div className="mt-3 rounded-xl border border-[#f0d7aa] bg-[#fff5e5] p-3 text-xs text-[#704e18]">
              <p className="flex items-center gap-1.5 font-bold">
                <AlertTriangle className="h-4 w-4 text-[#9b6a13]" aria-hidden="true" />
                Heads up: {preview.newContradictions.length} mixed message(s) spotted
              </p>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[#5c4a26]">
                {preview.newContradictions.map((c) => (
                  <li key={c.id}>
                    <strong>{c.title}:</strong> &ldquo;{c.quoteA}&rdquo; ({c.sourceA}) vs
                    &ldquo;{c.quoteB}&rdquo; ({c.sourceB})
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      <div className="rounded-2xl border border-[#dbe8ec] bg-white p-5 shadow-soft">
        <h4 className="text-sm font-bold text-ink">
          Replies added so far ({brief.replies.length})
        </h4>

        {brief.replies.length === 0 ? (
          <p className="mt-2 text-xs text-[#71828b]">
            No replies yet. Once your client gets back to you, paste their answer above.
          </p>
        ) : (
          <ul className="mt-3 space-y-2.5">
            {brief.replies.map((reply) => (
              <li
                key={reply.id}
                className="rounded-xl border border-[#cbe9d8] bg-[#e5f7ee]/45 p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#216449]">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {reply.label}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-[#627783]">
                      {new Date(reply.receivedAt).toLocaleString()}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRemoveReply(reply.id)}
                      aria-label={`Remove ${reply.label}`}
                      title={`Remove ${reply.label} and recalculate brief`}
                      className="rounded-md p-1 text-[#7c9099] hover:bg-[#fff0ed] hover:text-[#9f5149]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <p className="mt-1.5 whitespace-pre-wrap break-words text-[#384f5c]">
                  {reply.text}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex justify-end pt-1">
        <button
          type="button"
          onClick={onNextStep}
          className="br-primary-btn group inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold sm:text-sm"
        >
          <span>Next: Edit brief &amp; checklist</span>
          <ArrowRight
            className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
            aria-hidden="true"
          />
        </button>
      </div>
    </div>
  );
}
