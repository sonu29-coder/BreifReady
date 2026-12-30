import { CATEGORY_MAP } from '../config/requirementCategories.ts';
import type {
  BriefProject,
  ClientReply,
  ContradictionAlert,
  RequirementItem,
  VagueFinding,
} from '../types/brief.ts';
import { buildSummaryText } from './briefBuilder.ts';
import { detectContradictions } from './contradictionDetector.ts';
import { generateClientQuestions } from './questionGenerator.ts';
import { extractRequirementsFromRequest } from './ruleExtractor.ts';

export interface ReplyChangeItem {
  category: RequirementItem['category'];
  label: string;
  previousStatus: RequirementItem['status'];
  nextStatus: RequirementItem['status'];
  newQuote: string;
  newStatement: string;
}

export interface ReplyPreview {
  replyLabel: string;
  replyText: string;
  changes: ReplyChangeItem[];
  newVagueFindings: VagueFinding[];
  newContradictions: ContradictionAlert[];
  nextRequirements: RequirementItem[];
  nextContradictions: ContradictionAlert[];
}

function createReplyId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `reply-${crypto.randomUUID()}`;
  }
  return `reply-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Evaluates a pasted client reply against the active brief without mutating it.
 * - Never downgrades an already CONFIRMED item unless a user edits it manually.
 * - Promotes MISSING -> UNCLEAR/CONFIRMED and UNCLEAR -> CONFIRMED when backed
 *   by a verbatim quote from the new reply.
 * - Flags any contradictions created between the original request, past replies, and this reply.
 */
export function previewClientReply(brief: BriefProject, replyText: string): ReplyPreview {
  const replyNumber = brief.replies.length + 1;
  const replyLabel = `Reply #${replyNumber}`;
  const replyId = `preview-reply-${replyNumber}`;

  const extracted = extractRequirementsFromRequest(replyText);
  const taggedVague: VagueFinding[] = extracted.vagueFindings.map((f) => ({
    ...f,
    id: `${replyId}-${f.id}`,
    sourceId: replyId,
    sourceLabel: replyLabel,
  }));

  const changes: ReplyChangeItem[] = [];
  const nextRequirements: RequirementItem[] = brief.requirements.map((existing) => {
    const incoming = extracted.requirements.find((r) => r.category === existing.category);
    if (!incoming || incoming.status === 'MISSING' || !incoming.sourceQuote) {
      return existing;
    }

    const shouldUpgrade =
      (existing.status === 'MISSING' &&
        (incoming.status === 'CONFIRMED' || incoming.status === 'UNCLEAR')) ||
      (existing.status === 'UNCLEAR' && incoming.status === 'CONFIRMED');

    if (!shouldUpgrade) {
      return existing;
    }

    changes.push({
      category: existing.category,
      label: existing.label,
      previousStatus: existing.status,
      nextStatus: incoming.status,
      newQuote: incoming.sourceQuote,
      newStatement: incoming.statement,
    });

    return {
      ...existing,
      statement: incoming.statement,
      status: incoming.status,
      originalStatus: existing.originalStatus ?? existing.status,
      sourceQuote: incoming.sourceQuote,
      sourceId: replyId,
      sourceLabel: replyLabel,
      quoteSpan: incoming.quoteSpan,
      quoteVerified: incoming.quoteVerified,
      validationNote:
        incoming.status === 'CONFIRMED'
          ? `Confirmed from ${replyLabel} (exact quote verified).`
          : `Updated from ${replyLabel} — still needs clarity.`,
      isManuallyEdited: false,
    };
  });

  const existingResolved = new Set(
    brief.contradictions.filter((c) => c.resolved).map((c) => c.id)
  );
  const hypotheticalReplies: ClientReply[] = [
    ...brief.replies,
    {
      id: replyId,
      label: replyLabel,
      text: replyText,
      receivedAt: new Date().toISOString(),
    },
  ];

  const nextContradictions = detectContradictions(
    brief.rawRequest,
    hypotheticalReplies,
    existingResolved
  );
  const existingIds = new Set(brief.contradictions.map((c) => c.id));
  const newContradictions = nextContradictions.filter((c) => !existingIds.has(c.id));

  return {
    replyLabel,
    replyText,
    changes,
    newVagueFindings: taggedVague,
    newContradictions,
    nextRequirements,
    nextContradictions,
  };
}

/**
 * Applies a pasted client reply directly to the SAME BriefProject instance.
 */
export function applyClientReplyToBrief(brief: BriefProject, replyText: string): {
  updatedBrief: BriefProject;
  appliedChanges: number;
  newContradictions: number;
} {
  const cleaned = replyText.trim();
  const replyId = createReplyId();
  const replyNumber = brief.replies.length + 1;
  const replyLabel = `Reply #${replyNumber}`;

  const preview = previewClientReply(brief, cleaned);

  const newReply: ClientReply = {
    id: replyId,
    label: replyLabel,
    text: cleaned,
    receivedAt: new Date().toISOString(),
  };

  // Remap preview temporary replyId to the persisted replyId
  const nextRequirements = preview.nextRequirements.map((req) =>
    req.sourceId === `preview-reply-${replyNumber}`
      ? { ...req, sourceId: replyId }
      : req
  );

  const addedVague = preview.newVagueFindings.map((f) => ({
    ...f,
    id: f.id.replace(`preview-reply-${replyNumber}`, replyId),
    sourceId: replyId,
  }));

  const nextVagueFindings = [...brief.vagueFindings, ...addedVague];
  const nextReplies = [...brief.replies, newReply];

  const nextChecklist = brief.checklist.map((chk) => {
    if (chk.isCustom || !chk.relatedRequirementId) return chk;
    const req = nextRequirements.find((r) => r.id === chk.relatedRequirementId);
    if (!req) return chk;
    const def = CATEGORY_MAP[req.category];
    return {
      ...chk,
      status: req.status,
      label:
        req.status === 'CONFIRMED'
          ? `${def.checklistPrefix} (quote verified — ${req.sourceLabel ?? 'Original Request'})`
          : `${def.checklistPrefix} — To Be Confirmed`,
    };
  });

  // Preserve user-added custom questions and regenerate system questions for remaining gaps/contradictions
  const customQuestions = brief.questions.filter(
    (q) => q.relatedRequirementId === 'custom' || q.isManuallyEdited
  );
  const autoQuestions = generateClientQuestions(
    nextRequirements,
    nextVagueFindings,
    preview.nextContradictions
  );

  const mergedQuestions = [...customQuestions];
  for (const autoQ of autoQuestions) {
    const alreadyExists = customQuestions.some(
      (q) =>
        q.relatedRequirementId === autoQ.relatedRequirementId &&
        q.category === autoQ.category
    );
    if (!alreadyExists) {
      mergedQuestions.push(autoQ);
    }
  }

  const now = new Date().toISOString();
  const updatedSummaryText =
    preview.changes.length > 0
      ? `${replyLabel} applied — updated ${preview.changes.map((c) => c.label).join(', ')}.`
      : `${replyLabel} added to the brief thread.`;

  const updatedBrief: BriefProject = {
    ...brief,
    replies: nextReplies,
    requirements: nextRequirements,
    vagueFindings: nextVagueFindings,
    contradictions: preview.nextContradictions,
    checklist: nextChecklist,
    questions: mergedQuestions,
    summary: buildSummaryText(nextRequirements),
    activityLog: [
      {
        id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: now,
        message: updatedSummaryText,
      },
      ...brief.activityLog,
    ],
    humanReviewed: false,
    humanReviewedAt: null,
    updatedAt: now,
  };

  return {
    updatedBrief,
    appliedChanges: preview.changes.length,
    newContradictions: preview.newContradictions.length,
  };
}

/**
 * Removes an applied client reply and cleanly replays extraction over the
 * original request + remaining replies so quotes, contradictions, questions,
 * and checklist remain accurate and verified.
 */
export function removeClientReplyFromBrief(
  brief: BriefProject,
  replyId: string
): BriefProject {
  const removed = brief.replies.find((r) => r.id === replyId);
  const remainingReplies = brief.replies.filter((r) => r.id !== replyId);

  const baseExtracted = extractRequirementsFromRequest(brief.rawRequest);
  const baseRequirements = baseExtracted.requirements.map((req) => ({
    ...req,
    sourceId: req.sourceQuote ? 'original' : undefined,
    sourceLabel: req.sourceQuote ? 'Original Request' : undefined,
  }));
  const baseVague = baseExtracted.vagueFindings.map((f) => ({
    ...f,
    sourceId: 'original',
    sourceLabel: 'Original Request',
  }));

  const now = new Date().toISOString();
  const customQuestions = brief.questions.filter(
    (q) => q.relatedRequirementId === 'custom' || q.isManuallyEdited
  );
  const customChecklist = brief.checklist.filter((c) => c.isCustom);

  let rebuilt: BriefProject = {
    ...brief,
    replies: [],
    requirements: baseRequirements,
    vagueFindings: baseVague,
    contradictions: detectContradictions(brief.rawRequest, []),
    questions: customQuestions,
    checklist: brief.checklist
      .filter((c) => !c.isCustom)
      .map((chk) => {
        const req = baseRequirements.find((r) => r.id === chk.relatedRequirementId);
        if (!req) return chk;
        const def = CATEGORY_MAP[req.category];
        return {
          ...chk,
          status: req.status,
          label:
            req.status === 'CONFIRMED'
              ? `${def.checklistPrefix} (quote verified)`
              : `${def.checklistPrefix} — To Be Confirmed`,
        };
      }),
    activityLog: brief.activityLog,
    humanReviewed: false,
    humanReviewedAt: null,
    updatedAt: now,
  };

  for (const reply of remainingReplies) {
    rebuilt = applyClientReplyToBrief(rebuilt, reply.text).updatedBrief;
  }

  // Generate fresh auto-questions when zero remaining replies exist
  if (remainingReplies.length === 0) {
    const autoQuestions = generateClientQuestions(
      rebuilt.requirements,
      rebuilt.vagueFindings,
      rebuilt.contradictions
    );
    const mergedQuestions = [...customQuestions];
    for (const q of autoQuestions) {
      if (
        !customQuestions.some(
          (c) => c.relatedRequirementId === q.relatedRequirementId && c.category === q.category
        )
      ) {
        mergedQuestions.push(q);
      }
    }
    rebuilt.questions = mergedQuestions;
  }

  // Keep user's custom checklist items and restore original activity log + removal note
  rebuilt.checklist = [...rebuilt.checklist, ...customChecklist];
  rebuilt.summary = buildSummaryText(rebuilt.requirements);
  rebuilt.activityLog = [
    {
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: now,
      message: `${removed?.label ?? 'A reply'} removed — brief recalculated from remaining messages.`,
    },
    ...brief.activityLog,
  ];

  return rebuilt;
}
