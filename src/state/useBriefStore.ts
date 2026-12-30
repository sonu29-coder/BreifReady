import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ORIGINAL_SOURCE_ID,
  ORIGINAL_SOURCE_LABEL,
  TO_BE_CONFIRMED,
} from '../config/examples.ts';
import { CATEGORY_MAP } from '../config/requirementCategories.ts';
import {
  checkServerAiStatus,
  requestServerGeminiExtraction,
  type ServerAiStatus,
} from '../lib/aiClient.ts';
import {
  assembleBriefFromExtracted,
  buildBriefFromRequest,
  buildSummaryText,
  computeValidationStats,
} from '../lib/briefBuilder.ts';
import { verifyQuoteMatch } from '../lib/quoteValidator.ts';
import {
  applyClientReplyToBrief,
  removeClientReplyFromBrief,
} from '../lib/replyMerger.ts';
import { detectVagueTerms } from '../lib/ruleExtractor.ts';
import {
  clearAllSavedBriefs,
  deleteSavedBrief,
  loadSavedBriefs,
  upsertSavedBriefWithStatus,
} from '../lib/storage.ts';
import type {
  BriefProject,
  ChecklistItem,
  ClientQuestion,
  ExtractionMode,
  QuestionPriority,
  RequirementCategoryId,
  RequirementStatus,
} from '../types/brief.ts';

export type WorkspaceTab = 'requirements' | 'questions' | 'reply' | 'brief' | 'export';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'info' | 'warning';
}

export interface RequirementUpdatePayload {
  statement: string;
  status: RequirementStatus;
  sourceQuote: string;
}

export interface RequirementUpdateResult {
  ok: boolean;
  error?: string;
}

function nowIso(): string {
  return new Date().toISOString();
}

function createLocalId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function withLog(brief: BriefProject, message: string): BriefProject {
  return {
    ...brief,
    activityLog: [
      {
        id: createLocalId('act'),
        timestamp: nowIso(),
        message,
      },
      ...brief.activityLog,
    ].slice(0, 40),
  };
}

function findVerifiedQuoteAcrossSources(brief: BriefProject, quote: string) {
  const originalCheck = verifyQuoteMatch(brief.rawRequest, quote);
  if (originalCheck.verified && originalCheck.span) {
    return {
      verified: true,
      span: originalCheck.span,
      sourceId: ORIGINAL_SOURCE_ID,
      sourceLabel: ORIGINAL_SOURCE_LABEL,
      reason: null,
    };
  }

  for (const reply of brief.replies) {
    const replyCheck = verifyQuoteMatch(reply.text, quote);
    if (replyCheck.verified && replyCheck.span) {
      return {
        verified: true,
        span: replyCheck.span,
        sourceId: reply.id,
        sourceLabel: reply.label,
        reason: null,
      };
    }
  }

  return {
    verified: false,
    span: null,
    sourceId: undefined,
    sourceLabel: undefined,
    reason: originalCheck.reason,
  };
}

export function useBriefStore() {
  const [savedBriefs, setSavedBriefs] = useState<BriefProject[]>(() => loadSavedBriefs());
  const [activeBrief, setActiveBrief] = useState<BriefProject | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('requirements');
  const [focusedRequirementId, setFocusedRequirementId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [isAnalysing, setIsAnalysing] = useState(false);
  const [serverAiStatus, setServerAiStatus] = useState<ServerAiStatus>({
    checked: false,
    geminiConfigured: false,
    model: null,
  });

  const showToast = useCallback(
    (text: string, tone: ToastMessage['tone'] = 'info') => {
      setToast({ id: Date.now(), text, tone });
    },
    []
  );

  useEffect(() => {
    let active = true;
    void checkServerAiStatus().then((status) => {
      if (active) setServerAiStatus(status);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const stats = useMemo(
    () => (activeBrief ? computeValidationStats(activeBrief) : null),
    [activeBrief]
  );

  const mutateActiveBrief = useCallback(
    (updater: (brief: BriefProject) => BriefProject, resetReview = false) => {
      setActiveBrief((current) => {
        if (!current) return null;
        const updated = updater(current);
        return {
          ...updated,
          humanReviewed: resetReview ? false : updated.humanReviewed,
          humanReviewedAt: resetReview ? null : updated.humanReviewedAt,
          updatedAt: nowIso(),
        };
      });
    },
    []
  );

  const analyseRequest = useCallback(
    async (rawRequest: string, title: string, mode: ExtractionMode = 'rules') => {
      if (mode === 'gemini') {
        setIsAnalysing(true);
        const aiResult = await requestServerGeminiExtraction(rawRequest);
        setIsAnalysing(false);

        if (aiResult.ok) {
          const vagueFindings = detectVagueTerms(rawRequest);
          const { brief, downgradedCount } = assembleBriefFromExtracted({
            rawRequest,
            title,
            extractionMode: 'gemini',
            extractionModel: aiResult.model,
            extractionFallbackUsed: false,
            requirements: aiResult.requirements,
            vagueFindings,
            downgradedCount: aiResult.downgradedCount,
          });
          setActiveBrief(brief);
          setActiveTab('requirements');
          setFocusedRequirementId(null);

          if (downgradedCount > 0) {
            showToast(
              `Checked with AI Helper. ${downgradedCount} unverified item(s) moved to Needs clarity.`,
              'warning'
            );
          } else {
            showToast('Checked with AI Helper & verified exact words.', 'success');
          }
          return;
        }

        // Safe, quiet fallback to Built-In Check (no scary HTTP 503 messages)
        const { brief } = buildBriefFromRequest(rawRequest, title, {
          extractionFallbackUsed: true,
        });
        setActiveBrief(brief);
        setActiveTab('requirements');
        setFocusedRequirementId(null);
        const friendlyFallback =
          aiResult.code === 'UPSTREAM_BUSY' || aiResult.code === 'UPSTREAM_NETWORK_ERROR'
            ? 'AI Helper is busy right now — we used the Built-In Check so you can keep going.'
            : aiResult.code === 'GEMINI_NOT_CONFIGURED'
              ? 'AI Helper is not turned on yet — we used the Built-In Check instead.'
              : 'AI Helper hit a quick hiccup — we used the Built-In Check instead.';
        showToast(friendlyFallback, 'info');
        return;
      }

      const { brief, downgradedCount } = buildBriefFromRequest(rawRequest, title);
      setActiveBrief(brief);
      setActiveTab('requirements');
      setFocusedRequirementId(null);

      if (downgradedCount > 0) {
        showToast(
          `Analysed. ${downgradedCount} unverified item(s) downgraded to UNCLEAR.`,
          'warning'
        );
      } else if (brief.contradictions.length > 0) {
        showToast(
          `Analysed — ${brief.contradictions.length} contradiction alert(s) found.`,
          'warning'
        );
      } else {
        showToast('Request analysed with quote verification.', 'success');
      }
    },
    [showToast]
  );

  const applyReply = useCallback(
    (replyText: string) => {
      if (!activeBrief) return;
      const { updatedBrief, appliedChanges, newContradictions } =
        applyClientReplyToBrief(activeBrief, replyText);
      setActiveBrief(updatedBrief);

      if (newContradictions > 0) {
        showToast(
          `Updated brief (${appliedChanges} change(s), ${newContradictions} new mixed message(s)).`,
          'warning'
        );
      } else {
        showToast(
          `Brief updated with ${updatedBrief.replies.length > 0 ? updatedBrief.replies[updatedBrief.replies.length - 1].label : 'reply'} (${appliedChanges} change(s)).`,
          'success'
        );
      }
    },
    [activeBrief, showToast]
  );

  const removeReply = useCallback(
    (replyId: string) => {
      if (!activeBrief) return;
      const updated = removeClientReplyFromBrief(activeBrief, replyId);
      setActiveBrief(updated);
      showToast('Reply removed and brief recalculated.', 'info');
    },
    [activeBrief, showToast]
  );

  const toggleContradictionResolved = useCallback(
    (contradictionId: string) => {
      mutateActiveBrief((brief) => {
        const nextContradictions = brief.contradictions.map((c) =>
          c.id === contradictionId ? { ...c, resolved: !c.resolved } : c
        );
        const target = nextContradictions.find((c) => c.id === contradictionId);
        const nextQuestions = brief.questions.map((q) =>
          q.relatedRequirementId === contradictionId && target
            ? { ...q, included: !target.resolved }
            : q
        );
        const logMsg = target
          ? `${target.title} marked ${target.resolved ? 'sorted out' : 'reopened'}.`
          : 'Mixed message status updated.';
        return withLog(
          {
            ...brief,
            contradictions: nextContradictions,
            questions: nextQuestions,
          },
          logMsg
        );
      }, true);
    },
    [mutateActiveBrief]
  );

  const startNewBrief = useCallback(() => {
    setActiveBrief(null);
    setFocusedRequirementId(null);
    setActiveTab('requirements');
  }, []);

  const updateTitle = useCallback(
    (title: string) => {
      mutateActiveBrief((brief) => ({ ...brief, title }), true);
    },
    [mutateActiveBrief]
  );

  const updateSummary = useCallback(
    (summary: string) => {
      mutateActiveBrief((brief) => ({ ...brief, summary }), true);
    },
    [mutateActiveBrief]
  );

  const updateRequirement = useCallback(
    (
      requirementId: string,
      payload: RequirementUpdatePayload
    ): RequirementUpdateResult => {
      if (!activeBrief) {
        return { ok: false, error: 'No active brief loaded.' };
      }

      const trimmedQuote = payload.sourceQuote;
      const trimmedStatement = payload.statement.trim();

      if (payload.status === 'CONFIRMED') {
        const verification = findVerifiedQuoteAcrossSources(activeBrief, trimmedQuote);
        if (!verification.verified || !verification.span) {
          return {
            ok: false,
            error:
              'No quote, no "Confirmed": provide an exact verbatim quote from the original request or a client reply.',
          };
        }

        mutateActiveBrief((brief) => {
          const nextRequirements = brief.requirements.map((item) => {
            if (item.id !== requirementId) return item;
            const useVerifiedQuoteAsStatement =
              !trimmedStatement ||
              trimmedStatement.toLowerCase() === TO_BE_CONFIRMED.toLowerCase();
            return {
              ...item,
              status: 'CONFIRMED' as const,
              statement: useVerifiedQuoteAsStatement
                ? verification.span!.quote
                : trimmedStatement,
              sourceQuote: verification.span!.quote,
              sourceId: verification.sourceId,
              sourceLabel: verification.sourceLabel,
              quoteSpan: verification.span,
              quoteVerified: true,
              validationNote: `Manually verified against exact quote (${verification.sourceLabel}).`,
              isManuallyEdited: true,
            };
          });

          const nextChecklist = brief.checklist.map((chk) => {
            if (chk.relatedRequirementId !== requirementId) return chk;
            const def = CATEGORY_MAP[chk.category];
            return {
              ...chk,
              status: 'CONFIRMED' as const,
              label: chk.isCustom ? chk.label : `${def.checklistPrefix} (quote verified)`,
            };
          });

          return withLog(
            {
              ...brief,
              requirements: nextRequirements,
              checklist: nextChecklist,
              summary: buildSummaryText(nextRequirements),
            },
            `${brief.requirements.find((r) => r.id === requirementId)?.label ?? 'Requirement'} marked Confirmed with exact quote.`
          );
        }, true);

        showToast('Requirement updated and quote verified.', 'success');
        return { ok: true };
      }

      if (payload.status === 'MISSING') {
        mutateActiveBrief((brief) => {
          const nextRequirements = brief.requirements.map((item) =>
            item.id === requirementId
              ? {
                  ...item,
                  status: 'MISSING' as const,
                  statement: trimmedStatement || TO_BE_CONFIRMED,
                  sourceQuote: null,
                  sourceId: undefined,
                  sourceLabel: undefined,
                  quoteSpan: null,
                  quoteVerified: false,
                  validationNote: 'Marked missing during human review.',
                  isManuallyEdited: true,
                }
              : item
          );

          const nextChecklist = brief.checklist.map((chk) => {
            if (chk.relatedRequirementId !== requirementId) return chk;
            const def = CATEGORY_MAP[chk.category];
            return {
              ...chk,
              status: 'MISSING' as const,
              label: chk.isCustom
                ? chk.label
                : `${def.checklistPrefix} — ${TO_BE_CONFIRMED}`,
            };
          });

          return withLog(
            {
              ...brief,
              requirements: nextRequirements,
              checklist: nextChecklist,
              summary: buildSummaryText(nextRequirements),
            },
            `${brief.requirements.find((r) => r.id === requirementId)?.label ?? 'Requirement'} marked Not mentioned (To Be Confirmed).`
          );
        }, true);

        showToast('Requirement marked MISSING.', 'info');
        return { ok: true };
      }

      const verification = trimmedQuote
        ? findVerifiedQuoteAcrossSources(activeBrief, trimmedQuote)
        : {
            verified: false,
            span: null,
            sourceId: undefined,
            sourceLabel: undefined,
            reason: null,
          };

      mutateActiveBrief((brief) => {
        const nextRequirements = brief.requirements.map((item) =>
          item.id === requirementId
            ? {
                ...item,
                status: 'UNCLEAR' as const,
                statement: trimmedStatement || TO_BE_CONFIRMED,
                sourceQuote: trimmedQuote || null,
                sourceId: verification.verified ? verification.sourceId : undefined,
                sourceLabel: verification.verified ? verification.sourceLabel : undefined,
                quoteSpan: verification.verified ? verification.span : null,
                quoteVerified: verification.verified,
                validationNote: verification.verified
                  ? 'Marked unclear during human review.'
                  : trimmedQuote
                    ? verification.reason
                    : 'No exact quote linked.',
                isManuallyEdited: true,
              }
            : item
        );

        const nextChecklist = brief.checklist.map((chk) => {
          if (chk.relatedRequirementId !== requirementId) return chk;
          const def = CATEGORY_MAP[chk.category];
          return {
            ...chk,
            status: 'UNCLEAR' as const,
            label: chk.isCustom
              ? chk.label
              : `${def.checklistPrefix} — ${TO_BE_CONFIRMED}`,
          };
        });

        return withLog(
          {
            ...brief,
            requirements: nextRequirements,
            checklist: nextChecklist,
            summary: buildSummaryText(nextRequirements),
          },
          `${brief.requirements.find((r) => r.id === requirementId)?.label ?? 'Requirement'} marked Needs clarity.`
        );
      }, true);

      showToast('Requirement updated.', 'info');
      return { ok: true };
    },
    [activeBrief, mutateActiveBrief, showToast]
  );

  const toggleQuestionIncluded = useCallback(
    (questionId: string) => {
      mutateActiveBrief((brief) => ({
        ...brief,
        questions: brief.questions.map((q) =>
          q.id === questionId ? { ...q, included: !q.included } : q
        ),
      }));
    },
    [mutateActiveBrief]
  );

  const setAllQuestionsIncluded = useCallback(
    (included: boolean) => {
      mutateActiveBrief((brief) => ({
        ...brief,
        questions: brief.questions.map((q) => ({ ...q, included })),
      }));
      showToast(included ? 'All questions selected.' : 'All questions cleared.', 'info');
    },
    [mutateActiveBrief, showToast]
  );

  const updateQuestion = useCallback(
    (
      questionId: string,
      updates: { question: string; whyWeAsk: string; priority: QuestionPriority }
    ) => {
      mutateActiveBrief((brief) => ({
        ...brief,
        questions: brief.questions.map((q) =>
          q.id === questionId
            ? {
                ...q,
                question: updates.question.trim() || q.question,
                whyWeAsk: updates.whyWeAsk.trim() || q.whyWeAsk,
                priority: updates.priority,
                isManuallyEdited: true,
              }
            : q
        ),
      }), true);
      showToast('Question updated.', 'success');
    },
    [mutateActiveBrief, showToast]
  );

  const addCustomQuestion = useCallback(
    (questionText: string, whyWeAsk: string, priority: QuestionPriority) => {
      const cleaned = questionText.trim();
      if (!cleaned) return;

      const newQuestion: ClientQuestion = {
        id: createLocalId('q-custom'),
        priority,
        category: 'goal',
        relatedRequirementId: 'custom',
        question: cleaned,
        whyWeAsk:
          whyWeAsk.trim() ||
          'Added during human review to clarify scope before starting work.',
        included: true,
        isManuallyEdited: true,
      };

      mutateActiveBrief((brief) => ({
        ...brief,
        questions: [newQuestion, ...brief.questions],
      }), true);
      showToast('Custom question added.', 'success');
    },
    [mutateActiveBrief, showToast]
  );

  const deleteQuestion = useCallback(
    (questionId: string) => {
      mutateActiveBrief((brief) => ({
        ...brief,
        questions: brief.questions.filter((q) => q.id !== questionId),
      }), true);
      showToast('Question removed.', 'info');
    },
    [mutateActiveBrief, showToast]
  );

  const toggleChecklistItem = useCallback(
    (itemId: string) => {
      mutateActiveBrief((brief) => ({
        ...brief,
        checklist: brief.checklist.map((item) =>
          item.id === itemId ? { ...item, done: !item.done } : item
        ),
      }));
    },
    [mutateActiveBrief]
  );

  const updateChecklistLabel = useCallback(
    (itemId: string, label: string) => {
      const cleaned = label.trim();
      if (!cleaned) return;
      mutateActiveBrief((brief) => ({
        ...brief,
        checklist: brief.checklist.map((item) =>
          item.id === itemId ? { ...item, label: cleaned } : item
        ),
      }), true);
    },
    [mutateActiveBrief]
  );

  const addChecklistItem = useCallback(
    (label: string, category: RequirementCategoryId = 'definition_of_done') => {
      const cleaned = label.trim();
      if (!cleaned) return;

      const newItem: ChecklistItem = {
        id: createLocalId('chk-custom'),
        label: cleaned,
        category,
        relatedRequirementId: null,
        status: 'UNCLEAR',
        done: false,
        isCustom: true,
      };

      mutateActiveBrief((brief) => ({
        ...brief,
        checklist: [...brief.checklist, newItem],
      }), true);
      showToast('Checklist item added.', 'success');
    },
    [mutateActiveBrief, showToast]
  );

  const deleteChecklistItem = useCallback(
    (itemId: string) => {
      mutateActiveBrief((brief) => ({
        ...brief,
        checklist: brief.checklist.filter((item) => item.id !== itemId),
      }), true);
    },
    [mutateActiveBrief]
  );

  const setHumanReviewed = useCallback(
    (reviewed: boolean) => {
      mutateActiveBrief((brief) =>
        withLog(
          {
            ...brief,
            humanReviewed: reviewed,
            humanReviewedAt: reviewed ? new Date().toLocaleString() : null,
          },
          reviewed
            ? 'Human review completed — brief ready to share.'
            : 'Human review cleared — please review again before sharing.'
        )
      );
    },
    [mutateActiveBrief]
  );

  const saveCurrentBrief = useCallback((): boolean => {
    if (!activeBrief) return false;
    const toSave: BriefProject = { ...activeBrief, updatedAt: nowIso() };
    const { briefs: nextList, ok } = upsertSavedBriefWithStatus(toSave);
    if (!ok) {
      showToast('Could not save locally — browser storage may be full or blocked.', 'warning');
      return false;
    }
    setActiveBrief(toSave);
    setSavedBriefs(nextList);
    showToast('Saved locally in this browser.', 'success');
    return true;
  }, [activeBrief, showToast]);

  const loadBrief = useCallback(
    (brief: BriefProject) => {
      setActiveBrief(brief);
      setActiveTab('requirements');
      setFocusedRequirementId(null);
      showToast(`Loaded "${brief.title}".`, 'info');
    },
    [showToast]
  );

  const duplicateSavedBrief = useCallback(
    (id: string) => {
      const target = savedBriefs.find((b) => b.id === id);
      if (!target) return;
      const now = nowIso();
      const copyTitle = `${target.title} (Copy)`;
      const duplicated: BriefProject = {
        ...target,
        id: createLocalId('brief'),
        title: copyTitle,
        humanReviewed: false,
        humanReviewedAt: null,
        createdAt: now,
        updatedAt: now,
        activityLog: [
          {
            id: createLocalId('act'),
            timestamp: now,
            message: `Duplicated from "${target.title}".`,
          },
          ...target.activityLog,
        ].slice(0, 40),
      };
      const { briefs: nextList, ok } = upsertSavedBriefWithStatus(duplicated);
      if (!ok) {
        showToast('Could not duplicate — browser storage may be full or blocked.', 'warning');
        return;
      }
      setSavedBriefs(nextList);
      showToast(`Created copy "${copyTitle}".`, 'success');
    },
    [savedBriefs, showToast]
  );

  const removeSavedBrief = useCallback(
    (id: string) => {
      const next = deleteSavedBrief(id);
      setSavedBriefs(next);
      showToast('Saved brief deleted.', 'info');
    },
    [showToast]
  );

  const wipeAllSavedBriefs = useCallback(() => {
    clearAllSavedBriefs();
    setSavedBriefs([]);
    showToast('All locally saved briefs deleted.', 'info');
  }, [showToast]);

  return {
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
  };
}
