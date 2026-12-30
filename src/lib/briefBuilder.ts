import {
  ORIGINAL_SOURCE_ID,
  ORIGINAL_SOURCE_LABEL,
  TO_BE_CONFIRMED,
} from '../config/examples.ts';
import { CATEGORY_MAP } from '../config/requirementCategories.ts';
import type {
  BriefProject,
  ChecklistItem,
  ExtractionMode,
  RequirementItem,
  ValidationStats,
  VagueFinding,
} from '../types/brief.ts';
import { detectContradictions } from './contradictionDetector.ts';
import { generateClientQuestions } from './questionGenerator.ts';
import { extractRequirementsFromRequest } from './ruleExtractor.ts';

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function buildSummaryText(requirements: RequirementItem[]): string {
  const confirmed = requirements.filter((r) => r.status === 'CONFIRMED').length;
  const unclear = requirements.filter((r) => r.status === 'UNCLEAR').length;
  const missing = requirements.filter((r) => r.status === 'MISSING').length;

  const confirmedLabels = requirements
    .filter((r) => r.status === 'CONFIRMED')
    .map((r) => r.label);

  const openLabels = requirements
    .filter((r) => r.status !== 'CONFIRMED')
    .map((r) => r.label);

  const confirmedSentence =
    confirmedLabels.length > 0
      ? `Confirmed from exact quotes (${confirmed}): ${confirmedLabels.join(', ')}.`
      : 'No requirements are fully confirmed with verified quotes yet.';

  const openSentence =
    openLabels.length > 0
      ? `${TO_BE_CONFIRMED} (${unclear} unclear, ${missing} missing): ${openLabels.join(', ')}.`
      : 'All tracked requirement categories have verified quotes.';

  return `${confirmedSentence} ${openSentence}`;
}

export function buildInitialChecklist(requirements: RequirementItem[]): ChecklistItem[] {
  return requirements.map((item) => {
    const def = CATEGORY_MAP[item.category];
    return {
      id: `chk-${item.category}`,
      label:
        item.status === 'CONFIRMED'
          ? `${def.checklistPrefix} (quote verified)`
          : `${def.checklistPrefix} — ${TO_BE_CONFIRMED}`,
      category: item.category,
      relatedRequirementId: item.id,
      status: item.status,
      done: false,
      isCustom: false,
    };
  });
}

export function assembleBriefFromExtracted(params: {
  rawRequest: string;
  title?: string;
  extractionMode: ExtractionMode;
  extractionModel?: string | null;
  extractionFallbackUsed?: boolean;
  requirements: RequirementItem[];
  vagueFindings: VagueFinding[];
  downgradedCount: number;
}): { brief: BriefProject; downgradedCount: number } {
  const trimmedTitle = (params.title ?? '').trim();

  const taggedRequirements: RequirementItem[] = params.requirements.map((req) => ({
    ...req,
    sourceId: req.sourceQuote ? (req.sourceId ?? ORIGINAL_SOURCE_ID) : undefined,
    sourceLabel: req.sourceQuote ? (req.sourceLabel ?? ORIGINAL_SOURCE_LABEL) : undefined,
  }));

  const taggedVague: VagueFinding[] = params.vagueFindings.map((f) => ({
    ...f,
    sourceId: f.sourceId ?? ORIGINAL_SOURCE_ID,
    sourceLabel: f.sourceLabel ?? ORIGINAL_SOURCE_LABEL,
  }));

  const contradictions = detectContradictions(params.rawRequest, []);
  const questions = generateClientQuestions(
    taggedRequirements,
    taggedVague,
    contradictions
  );
  const checklist = buildInitialChecklist(taggedRequirements);
  const summary = buildSummaryText(taggedRequirements);
  const now = new Date().toISOString();

  const brief: BriefProject = {
    id: createId('brief'),
    title: trimmedTitle || 'Untitled Client Brief',
    rawRequest: params.rawRequest,
    replies: [],
    summary,
    extractionMode: params.extractionMode,
    extractionModel: params.extractionModel ?? null,
    extractionFallbackUsed: params.extractionFallbackUsed ?? false,
    requirements: taggedRequirements,
    vagueFindings: taggedVague,
    contradictions,
    questions,
    checklist,
    activityLog: [
      {
        id: createId('act'),
        timestamp: now,
        message:
          params.extractionMode === 'gemini'
            ? `Brief created with AI Helper (${params.extractionModel ?? 'Gemini'}) and verified against exact wording & fuzzy-word rules.`
            : params.extractionFallbackUsed
              ? 'Brief created with Built-In Check (AI Helper was temporarily busy).'
              : 'Brief created with Built-In Check and exact quote verification.',
      },
    ],
    humanReviewed: false,
    humanReviewedAt: null,
    createdAt: now,
    updatedAt: now,
  };

  return { brief, downgradedCount: params.downgradedCount };
}

export function buildBriefFromRequest(
  rawRequest: string,
  title = '',
  options?: { extractionFallbackUsed?: boolean }
): { brief: BriefProject; downgradedCount: number } {
  const { requirements, vagueFindings, downgradedCount } =
    extractRequirementsFromRequest(rawRequest);

  return assembleBriefFromExtracted({
    rawRequest,
    title,
    extractionMode: 'rules',
    extractionModel: null,
    extractionFallbackUsed: options?.extractionFallbackUsed ?? false,
    requirements,
    vagueFindings,
    downgradedCount,
  });
}

export function computeValidationStats(brief: BriefProject): ValidationStats {
  const confirmedCount = brief.requirements.filter((r) => r.status === 'CONFIRMED').length;
  const unclearCount = brief.requirements.filter((r) => r.status === 'UNCLEAR').length;
  const missingCount = brief.requirements.filter((r) => r.status === 'MISSING').length;
  const downgradedCount = brief.requirements.filter(
    (r) => r.originalStatus === 'CONFIRMED' && r.status === 'UNCLEAR'
  ).length;
  const openContradictionCount = brief.contradictions.filter((c) => !c.resolved).length;
  const highPriorityQuestionCount = brief.questions.filter(
    (q) => q.included && q.priority === 'HIGH'
  ).length;
  const includedQuestionCount = brief.questions.filter((q) => q.included).length;
  const completedChecklistCount = brief.checklist.filter((c) => c.done).length;

  return {
    confirmedCount,
    unclearCount,
    missingCount,
    downgradedCount,
    vagueCount: brief.vagueFindings.length,
    openContradictionCount,
    highPriorityQuestionCount,
    includedQuestionCount,
    completedChecklistCount,
    totalChecklistCount: brief.checklist.length,
    replyCount: brief.replies.length,
  };
}
