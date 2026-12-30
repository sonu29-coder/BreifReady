import { useEffect, useMemo, useState } from 'react';
import { Copy, FolderOpen, Inbox, Search, Trash2, X } from 'lucide-react';
import type { BriefProject } from '../../types/brief.ts';

interface SavedBriefsDrawerProps {
  open: boolean;
  savedBriefs: BriefProject[];
  activeBriefId: string | null;
  onClose: () => void;
  onLoad: (brief: BriefProject) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
}

export function SavedBriefsDrawer({
  open,
  savedBriefs,
  activeBriefId,
  onClose,
  onLoad,
  onDuplicate,
  onDelete,
  onClearAll,
}: SavedBriefsDrawerProps) {
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredBriefs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return savedBriefs;
    return savedBriefs.filter(
      (brief) =>
        brief.title.toLowerCase().includes(q) ||
        brief.rawRequest.toLowerCase().includes(q)
    );
  }, [savedBriefs, searchQuery]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setConfirmClearAll(false);
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="animate-fade-in fixed inset-0 z-40 flex justify-end bg-[#0d1f2a]/45 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-label="My saved briefs"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          setConfirmClearAll(false);
          onClose();
        }
      }}
    >
      <div className="animate-slide-in-right flex h-full w-full max-w-md flex-col border-l border-[#d7e4e8] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#dce9ed] bg-gradient-to-r from-[#eff8fb] to-[#f4f1ff] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#e1f7f2] to-[#e8eaff] text-[#526bc3]">
              <FolderOpen className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-bold leading-tight text-ink">My Briefs</h2>
              <p className="text-[11px] text-[#627783]">
                Kept privately on this device only
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setConfirmClearAll(false);
              onClose();
            }}
            aria-label="Close my briefs"
            className="rounded-xl border border-[#d9e5e9] bg-white p-1.5 text-[#536a75] hover:bg-[#fff2f0] hover:text-[#9d3c33]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {savedBriefs.length === 0 ? (
            <div className="flex flex-col items-center rounded-2xl border border-dashed border-[#cadde2] bg-[#f7fbfc] px-6 py-12 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#e1f7f2] to-[#e8eaff] text-[#526bc3]">
                <Inbox className="h-6 w-6" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-sm font-bold text-ink">Nothing saved yet</h3>
              <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#71828b]">
                Tap <strong className="text-ink">Save</strong> on any brief and it will show
                up right here.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {savedBriefs.length > 1 && (
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8a9ba3]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search saved briefs..."
                    aria-label="Search saved briefs"
                    className="w-full rounded-xl border border-[#d2e1e5] bg-[#fbfdfe] py-2 pl-9 pr-3 text-xs text-ink placeholder:text-[#8a9ca5] focus:border-[#748de0] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6884da]/20"
                  />
                </div>
              )}

              {filteredBriefs.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#cadde2] p-6 text-center text-xs text-[#71828b]">
                  No briefs match &ldquo;{searchQuery}&rdquo;.
                </p>
              ) : (
            <ul className="space-y-3">
              {filteredBriefs.map((brief, idx) => {
                const total = brief.requirements.length || 1;
                const confirmed = brief.requirements.filter((r) => r.status === 'CONFIRMED').length;
                const unclear = brief.requirements.filter((r) => r.status === 'UNCLEAR').length;
                const missing = brief.requirements.filter((r) => r.status === 'MISSING').length;
                const isActive = brief.id === activeBriefId;

                return (
                  <li
                    key={brief.id}
                    className={`animate-rise-in stagger-${Math.min(idx + 1, 10)} card-hover rounded-2xl border p-4 ${
                      isActive
                        ? 'border-[#8c83db]/60 bg-gradient-to-br from-[#f1f4ff] to-[#f9f1ff]'
                        : 'border-[#e0e9ec] bg-white hover:border-[#c9d9f2]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onLoad(brief);
                          onClose();
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-bold text-ink hover:text-blueberry">
                            {brief.title}
                          </p>
                          {isActive && (
                            <span className="rounded-full bg-[#4968c8] px-2 py-0.5 text-[10px] font-bold text-white">
                              Open
                            </span>
                          )}
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#627783]">
                          {brief.rawRequest}
                        </p>

                        <div className="mt-3 flex h-1.5 w-full overflow-hidden rounded-full bg-[#edf4f5]">
                          <div
                            className="bg-[#41a995]"
                            style={{ width: `${(confirmed / total) * 100}%` }}
                          />
                          <div
                            className="bg-[#f2bd54]"
                            style={{ width: `${(unclear / total) * 100}%` }}
                          />
                          <div
                            className="bg-[#ed876e]"
                            style={{ width: `${(missing / total) * 100}%` }}
                          />
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-2.5 text-[11px] font-semibold">
                          <span className="text-[#21705b]">{confirmed} confirmed</span>
                          <span className="text-[#a56818]">{unclear} unclear</span>
                          <span className="text-[#a24841]">{missing} missing</span>
                        </div>
                        <p className="mt-1.5 text-[10px] text-[#8a9ba3]">
                          Saved {new Date(brief.updatedAt).toLocaleString()}
                        </p>
                      </button>

                      <div className="flex flex-col gap-1">
                        <button
                          type="button"
                          onClick={() => onDuplicate(brief.id)}
                          aria-label={`Duplicate ${brief.title}`}
                          title="Make a copy"
                          className="rounded-lg p-1.5 text-[#8b9aa0] hover:bg-[#edf6f8] hover:text-[#25627b]"
                        >
                          <Copy className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(brief.id)}
                          aria-label={`Delete ${brief.title}`}
                          title="Delete brief"
                          className="rounded-lg p-1.5 text-[#8b9aa0] hover:bg-[#fff0ed] hover:text-[#9f5149]"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
              )}
            </div>
          )}
        </div>

        {savedBriefs.length > 0 && (
          <div className="border-t border-[#dce9ed] bg-[#f7fbfc] px-5 py-4">
            {!confirmClearAll ? (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="w-full rounded-xl border border-[#f1d1cb] bg-white px-3 py-2.5 text-xs font-bold text-[#a8413b] transition-colors hover:bg-[#fff0ed]"
              >
                Delete all saved briefs
              </button>
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-[#99473e]">
                  Delete all {savedBriefs.length} saved brief(s)? This can&apos;t be undone.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(false)}
                    className="flex-1 rounded-xl border border-[#d2e1e5] bg-white px-3 py-2 text-xs font-semibold text-[#2c5363]"
                  >
                    Keep them
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClearAll();
                      setConfirmClearAll(false);
                    }}
                    className="flex-1 rounded-xl bg-[#a8413b] px-3 py-2 text-xs font-bold text-white hover:bg-[#8e302b]"
                  >
                    Yes, delete all
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
