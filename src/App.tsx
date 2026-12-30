import { useState } from 'react';
import {
  Check,
  CheckSquare,
  Cpu,
  Download,
  HelpCircle,
  ListChecks,
  LockKeyhole,
  MessageSquarePlus,
  Save,
  Sparkles,
} from 'lucide-react';
import { HighlightedSource } from './components/analysis/HighlightedSource.tsx';
import { RequirementsList } from './components/analysis/RequirementsList.tsx';
import { BriefAndChecklistPanel } from './components/brief/BriefAndChecklistPanel.tsx';
import { ExportPanel } from './components/export/ExportPanel.tsx';
import { RequestInputPanel } from './components/input/RequestInputPanel.tsx';
import { AppHeader } from './components/layout/AppHeader.tsx';
import { ResponsibleBanner } from './components/layout/ResponsibleBanner.tsx';
import { SavedBriefsDrawer } from './components/modals/SavedBriefsDrawer.tsx';
import { QuestionsPanel } from './components/questions/QuestionsPanel.tsx';
import { ClientReplyPanel } from './components/reply/ClientReplyPanel.tsx';
import { Toast } from './components/ui/Toast.tsx';
import { formatQuestionsText } from './lib/exporter.ts';
import { computeBriefReadiness } from './lib/readiness.ts';
import { useBriefStore, type WorkspaceTab } from './state/useBriefStore.ts';

export default function App() {
  const {
    savedBriefs,
    activeBrief,
    stats,
    activeTab,
    setActiveTab,
    focusedRequirementId,
    setFocusedRequirementId,
    toast,
    showToast,
    isAnalysing,
    serverAiStatus,
    analyseRequest,
    applyReply,
    removeReply,
    toggleContradictionResolved,
    startNewBrief,
    updateTitle,
    updateSummary,
    updateRequirement,
    toggleQuestionIncluded,
    setAllQuestionsIncluded,
    updateQuestion,
    addCustomQuestion,
    deleteQuestion,
    toggleChecklistItem,
    updateChecklistLabel,
    addChecklistItem,
    deleteChecklistItem,
    setHumanReviewed,
    saveCurrentBrief,
    loadBrief,
    duplicateSavedBrief,
    removeSavedBrief,
    wipeAllSavedBriefs,
  } = useBriefStore();

  const [savedDrawerOpen, setSavedDrawerOpen] = useState(false);
  const [editingRawRequest, setEditingRawRequest] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  const handleSave = () => {
    const saved = saveCurrentBrief();
    if (!saved) return;
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 1600);
  };

  const handleCopyText = async (content: string, label: string) => {
    try {
      await navigator.clipboard.writeText(content);
      showToast(`Copied ${label}!`, 'success');
    } catch {
      showToast("Couldn't copy automatically — please select and copy from the box.", 'warning');
    }
  };

  const totalReqs = activeBrief?.requirements.length ?? 0;
  const readiness = activeBrief ? computeBriefReadiness(activeBrief) : null;
  const confirmedPct = totalReqs > 0 && stats ? (stats.confirmedCount / totalReqs) * 100 : 0;
  const unclearPct = totalReqs > 0 && stats ? (stats.unclearCount / totalReqs) * 100 : 0;
  const missingPct = totalReqs > 0 && stats ? (stats.missingCount / totalReqs) * 100 : 0;

  const friendlyTip = (() => {
    if (!stats || !activeBrief) return '';
    if (activeBrief.humanReviewed) {
      return 'Reviewed and ready! Head to Share to copy or download.';
    }
    if (stats.openContradictionCount > 0) {
      return 'Review the mixed message(s) below before confirming scope.';
    }
    if (stats.confirmedCount === 0) {
      return 'Copy the top questions, then paste your client’s reply.';
    }
    if (stats.unclearCount + stats.missingCount > 0) {
      return 'Nice progress — clear the open items or add a client reply.';
    }
    return 'All clear! Complete the quick review before sharing.';
  })();

  const tabs: {
    id: WorkspaceTab;
    step: string;
    label: string;
    shortLabel: string;
    count?: string;
    Icon: typeof ListChecks;
  }[] = [
    {
      id: 'requirements',
      step: '1',
      label: 'Details',
      shortLabel: 'Details',
      count: stats ? `${stats.confirmedCount}/${totalReqs}` : undefined,
      Icon: ListChecks,
    },
    {
      id: 'questions',
      step: '2',
      label: 'Questions',
      shortLabel: 'Ask',
      count: stats ? `${stats.includedQuestionCount}` : undefined,
      Icon: HelpCircle,
    },
    {
      id: 'reply',
      step: '3',
      label: 'Reply',
      shortLabel: 'Reply',
      count: stats && stats.replyCount > 0 ? `${stats.replyCount}` : undefined,
      Icon: MessageSquarePlus,
    },
    {
      id: 'brief',
      step: '4',
      label: 'Brief',
      shortLabel: 'Brief',
      count: stats
        ? `${stats.completedChecklistCount}/${stats.totalChecklistCount}`
        : undefined,
      Icon: CheckSquare,
    },
    {
      id: 'export',
      step: '5',
      label: 'Share',
      shortLabel: 'Share',
      Icon: Download,
    },
  ];

  return (
    <div className="flex min-h-screen flex-col text-ink">
      <AppHeader
        hasActiveBrief={activeBrief !== null}
        savedCount={savedBriefs.length}
        onOpenSaved={() => setSavedDrawerOpen(true)}
        onNewBrief={() => {
          setEditingRawRequest(false);
          startNewBrief();
        }}
      />
      <ResponsibleBanner />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {!activeBrief || editingRawRequest ? (
          <RequestInputPanel
            initialTitle={editingRawRequest && activeBrief ? activeBrief.title : ''}
            initialRequest={editingRawRequest && activeBrief ? activeBrief.rawRequest : ''}
            submitLabel={editingRawRequest ? 'Check Again' : 'Check This Request'}
            isAnalysing={isAnalysing}
            serverAiStatus={serverAiStatus}
            onCancel={editingRawRequest ? () => setEditingRawRequest(false) : undefined}
            onAnalyse={(raw, title, mode) => {
              void analyseRequest(raw, title, mode).then(() => {
                setEditingRawRequest(false);
              });
            }}
          />
        ) : (
          <div key={activeBrief.id} className="space-y-5">
            {/* Workspace Heading & Signature Pastel Summary Cards */}
            <div className="br-no-print animate-rise-in flex flex-wrap items-end justify-between gap-4">
              <div className="min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    setEditingRawRequest(false);
                    startNewBrief();
                  }}
                  className="text-xs font-bold text-[#39758b] hover:underline"
                >
                  &larr; New request
                </button>
                <div className="mt-2 flex flex-wrap items-center gap-2.5">
                  <h2 className="truncate font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                    {activeBrief.title}
                  </h2>
                  <span
                    key={activeBrief.humanReviewed ? 'approved' : 'pending'}
                    className={`animate-scale-in rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      activeBrief.humanReviewed
                        ? 'bg-[#e5f7ee] text-[#216449]'
                        : 'bg-white/90 text-[#46616e] ring-1 ring-[#d8e8ed]'
                    }`}
                  >
                    {activeBrief.humanReviewed ? 'Ready to share' : 'Draft · Review pending'}
                  </span>
                  <span
                    title={
                      activeBrief.extractionMode === 'gemini'
                        ? `Checked by Gemini AI (${activeBrief.extractionModel || 'server model'}) with exact quote & fuzzy-word rules.`
                        : activeBrief.extractionFallbackUsed
                          ? 'AI Helper was temporarily busy, so BriefReady ran the deterministic Built-In Check.'
                          : 'Checked offline by the deterministic Built-In Check.'
                    }
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      activeBrief.extractionMode === 'gemini'
                        ? 'bg-[#eef0ff] text-[#4556b8] ring-1 ring-[#d8dcf8]'
                        : activeBrief.extractionFallbackUsed
                          ? 'bg-[#fff5e4] text-[#9b6114] ring-1 ring-[#f2dcb3]'
                          : 'bg-[#edf7fa] text-[#356b7e] ring-1 ring-[#cde4ec]'
                    }`}
                  >
                    {activeBrief.extractionMode === 'gemini' ? (
                      <>
                        <Sparkles className="h-3 w-3" aria-hidden="true" />
                        {activeBrief.extractionModel
                          ? `AI · ${activeBrief.extractionModel}`
                          : 'AI Helper'}
                      </>
                    ) : (
                      <>
                        <Cpu className="h-3 w-3" aria-hidden="true" />
                        {activeBrief.extractionFallbackUsed
                          ? 'Built-In Check (AI busy)'
                          : 'Built-In Check'}
                      </>
                    )}
                  </span>
                </div>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-[#627783]">
                  <Sparkles className="h-3.5 w-3.5 text-[#526bc8]" aria-hidden="true" />
                  {friendlyTip}
                </p>
              </div>

              <button
                type="button"
                onClick={handleSave}
                className={`btn-press inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold shadow-sm ${
                  justSaved
                    ? 'border-[#c8e9d8] bg-[#e5f7ee] text-[#216449]'
                    : 'border-[#d2e1e5] bg-white text-[#2c5363] hover:bg-[#f1f8fa]'
                }`}
              >
                {justSaved ? (
                  <>
                    <Check className="animate-scale-in h-4 w-4" aria-hidden="true" />
                    Saved!
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4 text-[#4968c8]" aria-hidden="true" />
                    Save brief
                  </>
                )}
              </button>
            </div>

            {stats && readiness && (
              <div className="br-no-print animate-rise-in stagger-1 space-y-3">
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
                  <div className="col-span-2 flex items-center justify-between gap-3 rounded-[14px] border border-[#dbe8ec] bg-white px-4 py-3 shadow-soft lg:col-span-1">
                    <div className="min-w-0">
                      <span className="block text-[10px] font-extrabold uppercase tracking-wider text-[#59808e]">
                        Readiness
                      </span>
                      <span
                        className={`block truncate text-xs font-bold ${
                          readiness.level === 'high'
                            ? 'text-[#21705b]'
                            : readiness.level === 'medium'
                              ? 'text-[#a56818]'
                              : 'text-[#a24841]'
                        }`}
                      >
                        {readiness.label}
                      </span>
                    </div>
                    <strong
                      className={`font-display text-2xl font-extrabold tabular-nums ${
                        readiness.level === 'high'
                          ? 'text-[#21705b]'
                          : readiness.level === 'medium'
                            ? 'text-[#a56818]'
                            : 'text-[#a24841]'
                      }`}
                    >
                      {readiness.score}%
                    </strong>
                  </div>
                  <div className="br-summary-confirmed card-hover flex items-center justify-between rounded-[14px] px-4 py-3.5 shadow-soft">
                    <span className="text-xs font-semibold text-[#3f665a]">Confirmed</span>
                    <strong className="font-display text-2xl font-extrabold text-[#21705b]">
                      {stats.confirmedCount}
                    </strong>
                  </div>
                  <div className="br-summary-unclear card-hover flex items-center justify-between rounded-[14px] px-4 py-3.5 shadow-soft">
                    <span className="text-xs font-semibold text-[#7d6233]">Needs clarity</span>
                    <strong className="font-display text-2xl font-extrabold text-[#a56818]">
                      {stats.unclearCount}
                    </strong>
                  </div>
                  <div className="br-summary-missing card-hover flex items-center justify-between rounded-[14px] px-4 py-3.5 shadow-soft">
                    <span className="text-xs font-semibold text-[#7c534e]">Missing</span>
                    <strong className="font-display text-2xl font-extrabold text-[#a24841]">
                      {stats.missingCount}
                    </strong>
                  </div>
                  <div className="br-summary-lilac card-hover flex items-center justify-between rounded-[14px] px-4 py-3.5 shadow-soft">
                    <span className="text-xs font-semibold text-[#556091]">Client sources</span>
                    <strong className="font-display text-2xl font-extrabold text-[#5269c8]">
                      {1 + stats.replyCount}
                    </strong>
                  </div>
                </div>

                {/* Animated Progress Bar */}
                <div
                  className="flex h-2 w-full overflow-hidden rounded-full bg-white/80 ring-1 ring-[#dce8ec]"
                  role="img"
                  aria-label={`${stats.confirmedCount} confirmed, ${stats.unclearCount} unclear, ${stats.missingCount} missing`}
                >
                  <div
                    className="bg-[#41a995] transition-all duration-700 ease-out"
                    style={{ width: `${confirmedPct}%` }}
                  />
                  <div
                    className="bg-[#f2bd54] transition-all duration-700 ease-out"
                    style={{ width: `${unclearPct}%` }}
                  />
                  <div
                    className="bg-[#ed876e] transition-all duration-700 ease-out"
                    style={{ width: `${missingPct}%` }}
                  />
                </div>
              </div>
            )}

            {/* Main Two-Column Workspace */}
            <div className="grid gap-5 lg:grid-cols-12">
              <div className="animate-rise-in stagger-2 lg:col-span-5">
                <HighlightedSource
                  rawRequest={activeBrief.rawRequest}
                  replies={activeBrief.replies}
                  requirements={activeBrief.requirements}
                  vagueFindings={activeBrief.vagueFindings}
                  focusedRequirementId={focusedRequirementId}
                  onFocusRequirement={(reqId) => {
                    setFocusedRequirementId(reqId);
                    if (reqId) setActiveTab('requirements');
                  }}
                  onEditRawRequest={() => setEditingRawRequest(true)}
                  onCopyText={handleCopyText}
                />
              </div>

              <div className="animate-rise-in stagger-3 min-w-0 space-y-4 lg:col-span-7">
                <div
                  role="tablist"
                  aria-label="Brief workspace steps"
                  className="grid grid-cols-3 gap-1.5 rounded-2xl border border-[#dbe8ec] bg-white/95 p-1.5 shadow-soft sm:flex sm:flex-wrap"
                >
                  {tabs.map(({ id, step, label, shortLabel, count, Icon }) => {
                    const isActive = activeTab === id;
                    return (
                      <button
                        key={id}
                        role="tab"
                        type="button"
                        aria-selected={isActive}
                        onClick={() => setActiveTab(id)}
                        className={`btn-press inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-xl px-2 py-2.5 text-xs font-bold sm:flex-1 sm:gap-1.5 sm:px-2.5 sm:text-[13px] ${
                          isActive
                            ? 'br-tab-active'
                            : 'text-[#59727d] hover:bg-[#f2f8fa] hover:text-[#2b6379]'
                        }`}
                      >
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold ${
                            isActive
                              ? 'bg-white/25 text-white'
                              : 'bg-[#edf4f5] text-[#5169bd]'
                          }`}
                        >
                          {step}
                        </span>
                        <Icon className="hidden h-3.5 w-3.5 shrink-0 md:inline" aria-hidden="true" />
                        <span className="sm:hidden">{shortLabel}</span>
                        <span className="hidden sm:inline">{label}</span>
                        {count !== undefined && (
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                              isActive
                                ? 'bg-white/20 text-white'
                                : 'bg-[#edf4f5] text-[#59727d]'
                            }`}
                          >
                            {count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div key={activeTab} className="animate-rise-in rounded-[20px] border border-[#dbe8ec] bg-white/95 p-4 shadow-soft sm:p-6">
                  {activeTab === 'requirements' && (
                    <RequirementsList
                      requirements={activeBrief.requirements}
                      contradictions={activeBrief.contradictions}
                      focusedRequirementId={focusedRequirementId}
                      onFocusRequirement={setFocusedRequirementId}
                      onToggleContradictionResolved={toggleContradictionResolved}
                      onUpdateRequirement={updateRequirement}
                      onNextStep={() => setActiveTab('questions')}
                    />
                  )}

                  {activeTab === 'questions' && (
                    <QuestionsPanel
                      questions={activeBrief.questions}
                      onToggleIncluded={toggleQuestionIncluded}
                      onSetAllIncluded={setAllQuestionsIncluded}
                      onUpdateQuestion={updateQuestion}
                      onAddCustomQuestion={addCustomQuestion}
                      onDeleteQuestion={deleteQuestion}
                      onLogAnswer={applyReply}
                      onCopySelected={() =>
                        handleCopyText(formatQuestionsText(activeBrief), 'questions')
                      }
                      onNextStep={() => setActiveTab('reply')}
                    />
                  )}

                  {activeTab === 'reply' && (
                    <ClientReplyPanel
                      brief={activeBrief}
                      onApplyReply={applyReply}
                      onRemoveReply={removeReply}
                      onNextStep={() => setActiveTab('brief')}
                    />
                  )}

                  {activeTab === 'brief' && (
                    <BriefAndChecklistPanel
                      brief={activeBrief}
                      onUpdateTitle={updateTitle}
                      onUpdateSummary={updateSummary}
                      onToggleChecklist={toggleChecklistItem}
                      onUpdateChecklistLabel={updateChecklistLabel}
                      onAddChecklistItem={(label) => addChecklistItem(label)}
                      onDeleteChecklistItem={deleteChecklistItem}
                      onNextStep={() => setActiveTab('export')}
                    />
                  )}

                  {activeTab === 'export' && (
                    <ExportPanel
                      brief={activeBrief}
                      onSetHumanReviewed={setHumanReviewed}
                      onCopyText={handleCopyText}
                      onNotify={(msg) => showToast(msg, 'success')}
                    />
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      <footer className="mt-6 border-t border-[#dae7eb] bg-white/60 py-4 text-xs text-[#71858e]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
          <span>
            <strong className="font-bold text-ink">BriefReady</strong> &middot; Words before
            assumptions
          </span>
          <span className="inline-flex items-center gap-1.5">
            <LockKeyhole className="h-3.5 w-3.5" aria-hidden="true" />
            Local to this browser &middot; No auto-send
          </span>
        </div>
      </footer>

      <SavedBriefsDrawer
        open={savedDrawerOpen}
        savedBriefs={savedBriefs}
        activeBriefId={activeBrief?.id ?? null}
        onClose={() => setSavedDrawerOpen(false)}
        onLoad={loadBrief}
        onDuplicate={duplicateSavedBrief}
        onDelete={removeSavedBrief}
        onClearAll={wipeAllSavedBriefs}
      />

      <Toast toast={toast} />
    </div>
  );
}
