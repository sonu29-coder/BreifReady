import { Check, FolderOpen, LockKeyhole, Plus, Quote } from 'lucide-react';

interface AppHeaderProps {
  hasActiveBrief: boolean;
  savedCount: number;
  onOpenSaved: () => void;
  onNewBrief: () => void;
}

export function AppHeader({
  hasActiveBrief,
  savedCount,
  onOpenSaved,
  onNewBrief,
}: AppHeaderProps) {
  return (
    <header className="br-header sticky top-0 z-30">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
        <div className="br-brand flex min-w-0 cursor-default items-center gap-3">
          <span className="br-brand-mark shrink-0" aria-hidden="true">
            <Quote size={18} strokeWidth={2.5} />
            <Check size={10} strokeWidth={3} className="br-brand-check" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate font-display text-xl font-extrabold leading-tight tracking-tight text-ink">
                Brief<span className="br-brand-accent">Ready</span>
              </h1>
              <span className="hidden items-center gap-1 rounded-full border border-[#d8e8ed] bg-[#f2f8fa] px-2.5 py-0.5 text-[11px] font-semibold text-[#46616e] sm:inline-flex">
                <LockKeyhole className="h-3 w-3 text-[#34768a]" aria-hidden="true" />
                Saved on this device
              </span>
            </div>
            <p className="truncate text-xs text-slate-500">Make the ask clear.</p>
          </div>
        </div>

        <nav className="flex shrink-0 items-center gap-2" aria-label="Top menu">
          <button
            type="button"
            onClick={onOpenSaved}
            className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-[#d2e1e5] bg-white px-3.5 py-2 text-xs font-semibold text-[#2c5363] hover:border-[#a9cbd4] hover:bg-[#f1f8fa] sm:text-sm"
          >
            <FolderOpen className="h-4 w-4 text-ocean" aria-hidden="true" />
            <span className="hidden sm:inline">My Briefs</span>
            <span className="sm:hidden">Saved</span>
            {savedCount > 0 && (
              <span
                key={savedCount}
                className="animate-scale-in ml-0.5 rounded-full bg-blueberry px-1.5 py-0.5 text-[11px] font-bold leading-none text-white"
              >
                {savedCount}
              </span>
            )}
          </button>

          {hasActiveBrief && (
            <button
              type="button"
              onClick={onNewBrief}
              className="br-primary-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold sm:text-sm"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>New request</span>
            </button>
          )}
        </nav>
      </div>
    </header>
  );
}
