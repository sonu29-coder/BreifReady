import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ClipboardPaste,
  Cpu,
  Loader2,
  Quote,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { PPT_EXAMPLE_REQUEST } from '../../config/examples.ts';
import type { ServerAiStatus } from '../../lib/aiClient.ts';
import {
  detectSensitiveDetails,
  redactSensitiveDetails,
} from '../../lib/sensitiveDataDetector.ts';
import type { ExtractionMode } from '../../types/brief.ts';

interface RequestInputPanelProps {
  initialTitle?: string;
  initialRequest?: string;
  submitLabel?: string;
  isAnalysing?: boolean;
  serverAiStatus?: ServerAiStatus;
  onAnalyse: (rawRequest: string, title: string, mode: ExtractionMode) => void;
  onCancel?: () => void;
}

export function RequestInputPanel({
  initialTitle = '',
  initialRequest = '',
  submitLabel = 'Check This Request',
  isAnalysing = false,
  serverAiStatus = { checked: false, geminiConfigured: false, model: null },
  onAnalyse,
  onCancel,
}: RequestInputPanelProps) {
  const [title, setTitle] = useState(initialTitle);
  const [requestText, setRequestText] = useState(initialRequest);
  const [mode, setMode] = useState<ExtractionMode>('rules');
  const [error, setError] = useState<string | null>(null);
  const [examplePulse, setExamplePulse] = useState(false);

  const sensitiveFindings = useMemo(
    () => detectSensitiveDetails(requestText),
    [requestText]
  );

  const handleRedact = () => {
    const { redactedText } = redactSensitiveDetails(requestText);
    setRequestText(redactedText);
  };

  const handleTryExample = () => {
    setTitle(PPT_EXAMPLE_REQUEST.title);
    setRequestText(PPT_EXAMPLE_REQUEST.text);
    setError(null);
    setExamplePulse(true);
    window.setTimeout(() => setExamplePulse(false), 600);
  };

  const handleClear = () => {
    setTitle('');
    setRequestText('');
    setError(null);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!requestText.trim()) {
      setError('Paste a client message first so we can turn it into a clear brief.');
      return;
    }
    setError(null);
    onAnalyse(requestText.trim(), title.trim(), mode);
  };

  return (
    <section className="mx-auto w-full max-w-5xl py-2 sm:py-4">
      {/* Animated Hero Layout from briefready.zip */}
      <div className="mb-8 grid items-center gap-6 md:grid-cols-[minmax(0,1fr)_310px]">
        <div className="animate-rise-in text-center md:text-left">
          <div className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.13em] text-[#3e7488]">
            <span className="br-eyebrow-dot" aria-hidden="true" />
            Client request &rarr; clear brief
          </div>

          <h2 className="mt-4 font-display text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">
            Make the ask <span className="br-title-accent">clear.</span>
          </h2>

          <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-slate-600 md:mx-0">
            Turn a short or fuzzy message into a clear, quote-backed project brief &mdash;
            with every open question kept visible as{' '}
            <strong className="font-semibold text-ink">To Be Confirmed</strong>.
          </p>
        </div>

        {/* Floating Orbiting Showcase Visual */}
        <div className="hero-visual animate-rise-in stagger-2" aria-hidden="true">
          <div className="hero-orbit orbit-a" />
          <div className="hero-orbit orbit-b" />
          <div className="hero-center">
            <span className="hero-center-mark">
              <Quote size={21} strokeWidth={2.5} />
              <Check size={11} strokeWidth={3} className="hero-center-check" />
            </span>
            <strong className="font-display text-[15px] font-extrabold tracking-tight text-ink">
              BriefReady
            </strong>
            <small className="text-[10px] font-medium text-[#78909d]">
              Words before assumptions
            </small>
          </div>
          <div className="hero-note note-source">
            <Quote size={13} />
            Exact words
          </div>
          <div className="hero-note note-review">
            <ShieldCheck size={13} />
            Human check
          </div>
          <div className="hero-note note-flow">
            <span>REQUEST</span>
            <ArrowRight size={12} />
            <span>BRIEF</span>
          </div>
          <span className="hero-spark spark-a">&#10022;</span>
          <span className="hero-spark spark-b">&#10023;</span>
        </div>
      </div>

      {/* Main Paste Card */}
      <form
        onSubmit={handleSubmit}
        className="br-intake-card animate-rise-in stagger-3 rounded-[22px] p-5 sm:p-8"
      >
        <div className="relative z-10">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-xl font-bold tracking-tight text-ink">
                Start with your client&apos;s words
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Paste the exact message you received &mdash; email, WhatsApp, or chat.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d8e8ed] bg-[#f6fbfc] px-3 py-1.5 text-xs font-semibold text-[#46616e]">
              <span className="font-extrabold text-[#23657d]">01</span> Paste
            </span>
          </div>

          <div className="mt-5">
            <label
              htmlFor="brief-title"
              className="block text-sm font-semibold text-ink"
            >
              Project name{' '}
              <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="brief-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Portfolio Website or Bakery App Idea"
              className={`mt-1.5 w-full rounded-xl border border-[#ccdfe5] bg-[#fbfdfe] px-4 py-2.5 text-sm text-ink placeholder:text-[#8a9ca5] transition-all focus:border-[#748de0] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#6884da]/15 ${
                examplePulse ? 'ring-2 ring-[#69c8dc]' : ''
              }`}
            />
          </div>

          <div className="mt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="client-request"
                className="flex items-center gap-1.5 text-sm font-semibold text-ink"
              >
                <ClipboardPaste className="h-4 w-4 text-ocean" aria-hidden="true" />
                Client&apos;s message <span className="text-coral">*</span>
              </label>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleTryExample}
                  className="group btn-press inline-flex items-center gap-1.5 rounded-xl border border-[#d2e1e5] bg-white px-3 py-1.5 text-xs font-bold text-[#2c5363] hover:border-[#a9cbd4] hover:bg-[#f1f8fa]"
                >
                  <Sparkles
                    className="h-3.5 w-3.5 text-[#526bc8] transition-transform duration-300 group-hover:rotate-12 group-hover:scale-110"
                    aria-hidden="true"
                  />
                  Try PPT Example
                </button>
                {(title || requestText) && (
                  <button
                    type="button"
                    onClick={handleClear}
                    className="btn-press inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    Clear
                  </button>
                )}
              </div>
            </div>

            <textarea
              id="client-request"
              rows={7}
              value={requestText}
              onChange={(e) => {
                setRequestText(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Paste the client's project request here..."
              className={`mt-2 w-full resize-y rounded-[14px] border border-[#ccdfe5] bg-[#fbfdfe] px-4 py-3.5 text-[15px] leading-relaxed text-ink placeholder:text-[#8a9ca5] transition-all focus:border-[#748de0] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#6884da]/15 ${
                examplePulse ? 'animate-highlight-pulse border-[#6884da] bg-white' : ''
              }`}
            />

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>
                Just testing? Try <strong className="text-ink">&ldquo;{PPT_EXAMPLE_REQUEST.text}&rdquo;</strong>
              </span>
              <span className="font-medium tabular-nums">
                {requestText.length.toLocaleString()} characters
              </span>
            </div>

            {error && (
              <p
                role="alert"
                className="animate-scale-in mt-2.5 rounded-xl border border-[#f0d2cb] bg-[#fff0eb] px-3 py-2 text-xs font-semibold text-[#99473e]"
              >
                {error}
              </p>
            )}

            {sensitiveFindings.length > 0 && (
              <div
                role="alert"
                className="animate-rise-in mt-3 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#f0d7aa] bg-[#fff5e5] px-3.5 py-2.5 text-xs text-[#704e18]"
              >
                <div className="flex items-start gap-2">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#9b6a13]" aria-hidden="true" />
                  <p>
                    <strong>Sensitive detail spotted:</strong>{' '}
                    {[...new Set(sensitiveFindings.map((f) => f.label))].join(', ')}. Consider
                    hiding it before saving or sharing.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleRedact}
                  className="btn-press inline-flex items-center gap-1 rounded-lg border border-[#e3c287] bg-white px-2.5 py-1 text-[11px] font-bold text-[#704e18] hover:bg-[#fffaf0]"
                >
                  <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                  Hide sensitive details ({sensitiveFindings.length})
                </button>
              </div>
            )}
          </div>

          {/* Friendly Mode Choice */}
          <div className="mt-5 rounded-2xl border border-[#dce9f2] bg-gradient-to-r from-[#effaf7] to-[#f0f2ff] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#244e54]">
                How should we check this message?
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                  serverAiStatus.geminiConfigured
                    ? 'bg-[#e5f7ee] text-[#216449]'
                    : 'bg-white text-[#46616e] ring-1 ring-[#d8e8ed]'
                }`}
              >
                {serverAiStatus.geminiConfigured
                  ? 'AI Helper is ready'
                  : 'Built-in check ready'}
              </span>
            </div>

            <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                aria-pressed={mode === 'rules'}
                onClick={() => setMode('rules')}
                className={`btn-press flex items-start gap-2.5 rounded-xl border p-3 text-left text-xs ${
                  mode === 'rules'
                    ? 'border-[#5274d3] bg-white shadow-sm ring-2 ring-[#5274d3]/20'
                    : 'border-white/80 bg-white/65 hover:bg-white'
                }`}
              >
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#2b8f83]" aria-hidden="true" />
                <span>
                  <strong className="block text-ink">Built-In Check (Recommended)</strong>
                  <span className="text-slate-500">Private, fast, works offline with no setup.</span>
                </span>
              </button>

              <button
                type="button"
                aria-pressed={mode === 'gemini'}
                onClick={() => setMode('gemini')}
                className={`btn-press flex items-start gap-2.5 rounded-xl border p-3 text-left text-xs ${
                  mode === 'gemini'
                    ? 'border-[#5274d3] bg-white shadow-sm ring-2 ring-[#5274d3]/20'
                    : 'border-white/80 bg-white/65 hover:bg-white'
                }`}
              >
                <Cpu className="mt-0.5 h-4 w-4 shrink-0 text-[#526bc8]" aria-hidden="true" />
                <span>
                  <strong className="block text-ink">AI Helper (Optional)</strong>
                  <span className="text-slate-500">
                    {serverAiStatus.geminiConfigured
                      ? 'Uses server AI and still checks exact words.'
                      : 'Runs when enabled on the server; falls back safely.'}
                  </span>
                </span>
              </button>
            </div>
            {mode === 'gemini' && !serverAiStatus.geminiConfigured && (
              <p className="mt-2 text-[11px] text-[#4f6974]">
                AI Helper isn&apos;t turned on yet — clicking continue safely uses the{' '}
                <strong className="text-ink">Built-In Check</strong>. No secret keys are ever
                asked for here.
              </p>
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#e7f0f3] pt-5">
            <span className="text-sm text-slate-500">
              No quote, no &ldquo;Confirmed.&rdquo; You review before sharing.
            </span>

            <div className="flex w-full items-center justify-end gap-2.5 sm:w-auto">
              {onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  disabled={isAnalysing}
                  className="btn-press rounded-xl border border-[#d2e1e5] bg-white px-4 py-2.5 text-sm font-semibold text-[#2c5363] hover:bg-[#f1f8fa] disabled:opacity-50"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                disabled={!requestText.trim() || isAnalysing}
                className="br-primary-btn group inline-flex items-center justify-center gap-2 rounded-xl px-6 py-2.5 text-sm font-bold"
              >
                {isAnalysing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Reading message…</span>
                  </>
                ) : (
                  <>
                    <Wand2 className="h-4 w-4" aria-hidden="true" />
                    <span>{submitLabel}</span>
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Signature 3 Pastel Principle Cards from briefready.zip */}
      <div className="mt-6 grid gap-3.5 sm:grid-cols-3">
        <div className="br-guide-1 animate-rise-in stagger-4 card-hover flex items-start gap-3 rounded-2xl p-4 shadow-soft">
          <span className="mt-0.5 text-[11px] font-extrabold tracking-wider text-[#2b8f83]">
            01
          </span>
          <div>
            <strong className="text-sm font-bold text-ink">Evidence first</strong>
            <p className="mt-1 text-xs leading-relaxed text-[#627783]">
              Every confirmed detail points directly to your client&apos;s exact words.
            </p>
          </div>
        </div>

        <div className="br-guide-2 animate-rise-in stagger-5 card-hover flex items-start gap-3 rounded-2xl p-4 shadow-soft">
          <span className="mt-0.5 text-[11px] font-extrabold tracking-wider text-[#7763bc]">
            02
          </span>
          <div>
            <strong className="text-sm font-bold text-ink">Open points stay open</strong>
            <p className="mt-1 text-xs leading-relaxed text-[#627783]">
              Missing details stay visible and marked &ldquo;To Be Confirmed&rdquo;.
            </p>
          </div>
        </div>

        <div className="br-guide-3 animate-rise-in stagger-6 card-hover flex items-start gap-3 rounded-2xl p-4 shadow-soft">
          <span className="mt-0.5 text-[11px] font-extrabold tracking-wider text-[#d17b58]">
            03
          </span>
          <div>
            <strong className="text-sm font-bold text-ink">You stay in control</strong>
            <p className="mt-1 text-xs leading-relaxed text-[#627783]">
              Review, edit, and approve before you copy or download anything.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
