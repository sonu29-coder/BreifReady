import { useEffect, useMemo, useState } from 'react';
import {
  Copy,
  Download,
  FileCode2,
  FileText,
  MessageSquareText,
  Printer,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  downloadTextFile,
  formatBriefJson,
  formatBriefMarkdown,
  formatBriefPlainText,
  formatClientMessage,
} from '../../lib/exporter.ts';
import { detectSensitiveDetails } from '../../lib/sensitiveDataDetector.ts';
import type { BriefProject } from '../../types/brief.ts';

interface ExportPanelProps {
  brief: BriefProject;
  onSetHumanReviewed: (reviewed: boolean) => void;
  onCopyText: (content: string, label: string) => void;
  onNotify: (text: string) => void;
}

function slugifyFilename(title: string): string {
  const cleaned = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'briefready-brief';
}

export function ExportPanel({
  brief,
  onSetHumanReviewed,
  onCopyText,
  onNotify,
}: ExportPanelProps) {
  const [checkQuotes, setCheckQuotes] = useState(brief.humanReviewed);
  const [checkTbc, setCheckTbc] = useState(brief.humanReviewed);
  const [checkPrivacy, setCheckPrivacy] = useState(brief.humanReviewed);
  const [previewFormat, setPreviewFormat] = useState<'message' | 'markdown' | 'text'>('message');

  const sensitiveCount = useMemo(() => {
    const combined = [brief.rawRequest, ...brief.replies.map((r) => r.text)].join('\n');
    return detectSensitiveDetails(combined).length;
  }, [brief.rawRequest, brief.replies]);

  useEffect(() => {
    if (!brief.humanReviewed) {
      setCheckQuotes(false);
      setCheckTbc(false);
      setCheckPrivacy(false);
    }
  }, [brief.humanReviewed]);

  const checkedCount = [checkQuotes, checkTbc, checkPrivacy].filter(Boolean).length;
  const allChecksTicked = checkedCount === 3;

  const updateCheck = (
    setter: (v: boolean) => void,
    nextVal: boolean,
    otherA: boolean,
    otherB: boolean
  ) => {
    setter(nextVal);
    const willBeApproved = nextVal && otherA && otherB;
    if (willBeApproved !== brief.humanReviewed) {
      onSetHumanReviewed(willBeApproved);
    }
  };

  const clientMessage = formatClientMessage(brief);
  const markdown = formatBriefMarkdown(brief);
  const plainText = formatBriefPlainText(brief);
  const jsonText = formatBriefJson(brief);
  const baseName = slugifyFilename(brief.title);

  const handleDownload = (ext: 'md' | 'txt' | 'json') => {
    if (ext === 'md') {
      downloadTextFile(`${baseName}.md`, markdown, 'text/markdown;charset=utf-8');
    } else if (ext === 'txt') {
      downloadTextFile(`${baseName}.txt`, plainText, 'text/plain;charset=utf-8');
    } else {
      downloadTextFile(`${baseName}.json`, jsonText, 'application/json;charset=utf-8');
    }
    onNotify(`Saved ${baseName}.${ext} to your computer.`);
  };

  return (
    <div className="space-y-4">
      {/* Signature Deep Ocean -> Blueberry -> Plum Review Bar from briefready.zip */}
      <div className="br-review-bar rounded-[18px] p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span
              key={brief.humanReviewed ? 'icon-ok' : 'icon-lock'}
              className={`animate-scale-in flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                brief.humanReviewed
                  ? 'bg-[#266456] text-[#b8f0d6]'
                  : 'bg-[#284b5c] text-[#9be0e5]'
              }`}
            >
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-white">
                {brief.humanReviewed
                  ? 'Reviewed by you — ready to share!'
                  : 'Human review required'}
              </h3>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-[#c9d8e2]">
                {brief.humanReviewed
                  ? `Approved at ${brief.humanReviewedAt ?? 'just now'}. Any edit will ask for another quick review.`
                  : 'Tick these 3 quick boxes to unlock copy and download buttons.'}
              </p>
            </div>
          </div>

          <span
            key={brief.humanReviewed ? 'ready' : `count-${checkedCount}`}
            className={`animate-scale-in rounded-full px-3 py-1 text-[11px] font-bold ${
              brief.humanReviewed
                ? 'bg-[#8de0d2] text-[#142e3b]'
                : 'bg-white/15 text-[#c8f6ed]'
            }`}
          >
            {brief.humanReviewed ? 'Ready!' : `${checkedCount} / 3 ticked`}
          </span>
        </div>

        <div className="mt-4 space-y-2 text-xs">
          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-white/10 p-3 text-white transition-colors hover:bg-white/15">
            <input
              type="checkbox"
              checked={checkQuotes}
              onChange={(e) =>
                updateCheck(setCheckQuotes, e.target.checked, checkTbc, checkPrivacy)
              }
              className="mt-0.5 h-4 w-4 rounded accent-[#8de0d2]"
            />
            <span>
              I checked that every <strong>Confirmed</strong> item uses my client&apos;s exact words.
            </span>
          </label>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-white/10 p-3 text-white transition-colors hover:bg-white/15">
            <input
              type="checkbox"
              checked={checkTbc}
              onChange={(e) =>
                updateCheck(setCheckTbc, e.target.checked, checkQuotes, checkPrivacy)
              }
              className="mt-0.5 h-4 w-4 rounded accent-[#8de0d2]"
            />
            <span>
              I checked that open items are clearly labeled <strong>To Be Confirmed</strong>.
            </span>
          </label>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-white/10 p-3 text-white transition-colors hover:bg-white/15">
            <input
              type="checkbox"
              checked={checkPrivacy}
              onChange={(e) =>
                updateCheck(setCheckPrivacy, e.target.checked, checkQuotes, checkTbc)
              }
              className="mt-0.5 h-4 w-4 rounded accent-[#8de0d2]"
            />
            <span>
              I made sure there are no passwords, private details, or guesses inside.
            </span>
          </label>
        </div>

        {sensitiveCount > 0 && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#f0d7aa]/60 bg-[#fff5e5] px-3 py-2 text-xs text-[#704e18]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#9b6a13]" aria-hidden="true" />
            <span>
              <strong>Privacy heads-up:</strong> {sensitiveCount} possible sensitive detail(s)
              (like an email, phone number, or key) were detected in the client text. Double-check
              before sharing.
            </span>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/15 pt-4">
          <button
            type="button"
            disabled={!allChecksTicked}
            onClick={() => onCopyText(clientMessage, 'client message')}
            className="br-aqua-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold"
          >
            <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
            Copy Message
          </button>
          <button
            type="button"
            disabled={!allChecksTicked}
            onClick={() => onCopyText(markdown, 'Markdown brief')}
            className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            Markdown
          </button>
          <button
            type="button"
            disabled={!allChecksTicked}
            onClick={() => onCopyText(plainText, 'plain text brief')}
            className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            Text
          </button>
          <button
            type="button"
            disabled={!allChecksTicked}
            onClick={() => window.print()}
            className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            Print / PDF
          </button>
          <div className="flex items-center gap-1 rounded-xl border border-white/20 bg-white/10 p-1">
            <button
              type="button"
              disabled={!allChecksTicked}
              onClick={() => handleDownload('md')}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-white hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Download className="h-3 w-3" aria-hidden="true" />
              .md
            </button>
            <button
              type="button"
              disabled={!allChecksTicked}
              onClick={() => handleDownload('txt')}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-white hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Download className="h-3 w-3" aria-hidden="true" />
              .txt
            </button>
            <button
              type="button"
              disabled={!allChecksTicked}
              onClick={() => handleDownload('json')}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-white hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Download className="h-3 w-3" aria-hidden="true" />
              .json
            </button>
          </div>
        </div>
      </div>

      {/* Preview Card (also used as the clean Print / PDF sheet) */}
      <div className="br-print-sheet rounded-2xl border border-[#dbe8ec] bg-white p-5 shadow-soft">
        <div className="br-no-print mb-3 flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-bold text-ink">Preview what you&apos;ll share</h4>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPreviewFormat('message')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                previewFormat === 'message'
                  ? 'br-tab-active'
                  : 'bg-[#f2f8fa] text-[#46616e] hover:bg-[#e5f1f5]'
              }`}
            >
              <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
              Client message
            </button>
            <button
              type="button"
              onClick={() => setPreviewFormat('markdown')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                previewFormat === 'markdown'
                  ? 'br-tab-active'
                  : 'bg-[#f2f8fa] text-[#46616e] hover:bg-[#e5f1f5]'
              }`}
            >
              <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
              Markdown look
            </button>
            <button
              type="button"
              onClick={() => setPreviewFormat('text')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                previewFormat === 'text'
                  ? 'br-tab-active'
                  : 'bg-[#f2f8fa] text-[#46616e] hover:bg-[#e5f1f5]'
              }`}
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              Plain text look
            </button>
          </div>
        </div>

        <pre
          key={previewFormat}
          className="animate-fade-in max-h-[460px] overflow-auto whitespace-pre-wrap break-words rounded-xl border border-[#e0e9ec] bg-[#fbfdfe] p-4 font-mono text-xs leading-relaxed text-[#263f4a]"
        >
          {previewFormat === 'message'
            ? clientMessage
            : previewFormat === 'markdown'
              ? markdown
              : plainText}
        </pre>
      </div>
    </div>
  );
}
