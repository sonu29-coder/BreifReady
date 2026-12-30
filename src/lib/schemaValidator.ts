import { z } from 'zod';
import type { BriefProject } from '../types/brief.ts';

export const RequirementStatusSchema = z.enum(['CONFIRMED', 'UNCLEAR', 'MISSING']);

export const RequirementCategoryIdSchema = z.enum([
  'goal',
  'pages',
  'features',
  'content',
  'users',
  'platform',
  'timeline',
  'budget',
  'constraints',
  'definition_of_done',
]);

export const QuestionPrioritySchema = z.enum(['HIGH', 'MEDIUM', 'LOW']);

export const ExtractionModeSchema = z.enum(['rules', 'gemini']);

export const SourceSpanSchema = z
  .object({
    start: z.number().int().nonnegative(),
    end: z.number().int().positive(),
    quote: z.string().min(1),
  })
  .strict()
  .refine((span) => span.end > span.start, {
    message: 'Span end must be greater than span start.',
  });

export const ClientReplySchema = z
  .object({
    id: z.string().min(1),
    label: z.string().min(1),
    text: z.string().min(1),
    receivedAt: z.string().min(1),
  })
  .strict();

export const VagueFindingSchema = z
  .object({
    id: z.string().min(1),
    term: z.string().min(1),
    quote: z.string().min(1),
    start: z.number().int().nonnegative(),
    end: z.number().int().positive(),
    category: z.union([RequirementCategoryIdSchema, z.literal('general')]),
    reason: z.string().min(1),
    suggestion: z.string().min(1),
    sourceId: z.string().min(1).optional(),
    sourceLabel: z.string().min(1).optional(),
  })
  .strict();

export const ContradictionAlertSchema = z
  .object({
    id: z.string().min(1),
    severity: z.enum(['HIGH', 'MEDIUM']),
    kind: z.enum([
      'deadline_conflict',
      'budget_conflict',
      'page_count_conflict',
      'scope_vs_timeline',
      'simplicity_vs_scope',
      'budget_vs_scope',
      'content_conflict',
    ]),
    title: z.string().min(1),
    explanation: z.string().min(1),
    quoteA: z.string().min(1),
    sourceA: z.string().min(1),
    quoteB: z.string().min(1),
    sourceB: z.string().min(1),
    suggestedQuestion: z.string().min(1),
    resolved: z.boolean(),
  })
  .strict();

export const RequirementItemSchema = z
  .object({
    id: z.string().min(1),
    category: RequirementCategoryIdSchema,
    label: z.string().min(1),
    statement: z.string().min(1),
    status: RequirementStatusSchema,
    originalStatus: RequirementStatusSchema.optional(),
    sourceQuote: z.string().nullable(),
    sourceId: z.string().min(1).optional(),
    sourceLabel: z.string().min(1).optional(),
    quoteSpan: SourceSpanSchema.nullable(),
    quoteVerified: z.boolean(),
    validationNote: z.string().nullable(),
    isManuallyEdited: z.boolean(),
  })
  .strict();

export const ClientQuestionSchema = z
  .object({
    id: z.string().min(1),
    priority: QuestionPrioritySchema,
    category: RequirementCategoryIdSchema,
    relatedRequirementId: z.string().min(1),
    question: z.string().min(1),
    whyWeAsk: z.string().min(1),
    included: z.boolean(),
    isManuallyEdited: z.boolean(),
  })
  .strict();

export const ChecklistItemSchema = z
  .object({
    id: z.string().min(1),
    label: z.string().min(1),
    category: RequirementCategoryIdSchema,
    relatedRequirementId: z.string().nullable(),
    status: RequirementStatusSchema,
    done: z.boolean(),
    isCustom: z.boolean(),
  })
  .strict();

export const ActivityEntrySchema = z
  .object({
    id: z.string().min(1),
    timestamp: z.string().min(1),
    message: z.string().min(1),
  })
  .strict();

export const BriefProjectSchema = z
  .object({
    id: z.string().min(1),
    title: z.string(),
    rawRequest: z.string(),
    replies: z.array(ClientReplySchema).default([]),
    summary: z.string(),
    extractionMode: ExtractionModeSchema.default('rules'),
    extractionModel: z.string().nullable().optional(),
    extractionFallbackUsed: z.boolean().optional(),
    requirements: z.array(RequirementItemSchema),
    vagueFindings: z.array(VagueFindingSchema),
    contradictions: z.array(ContradictionAlertSchema).default([]),
    questions: z.array(ClientQuestionSchema),
    checklist: z.array(ChecklistItemSchema),
    activityLog: z.array(ActivityEntrySchema).default([]),
    humanReviewed: z.boolean(),
    humanReviewedAt: z.string().nullable(),
    createdAt: z.string().min(1),
    updatedAt: z.string().min(1),
  })
  .strict();

export const SavedBriefsArraySchema = z.array(BriefProjectSchema);

/**
 * Strict JSON contract used by the server-side Gemini extraction endpoint.
 * Rejects any unexpected properties or invalid statuses.
 */
export const ExtractionOutputContractSchema = z
  .object({
    requirements: z.array(
      z
        .object({
          category: RequirementCategoryIdSchema,
          statement: z.string().min(1),
          status: RequirementStatusSchema,
          sourceQuote: z.string().nullable(),
        })
        .strict()
    ),
  })
  .strict();

export function parseSavedBriefs(raw: unknown): BriefProject[] {
  const result = SavedBriefsArraySchema.safeParse(raw);
  if (!result.success) {
    return [];
  }
  return result.data;
}
