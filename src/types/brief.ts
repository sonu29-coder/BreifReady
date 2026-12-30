export type RequirementStatus = 'CONFIRMED' | 'UNCLEAR' | 'MISSING';

export type RequirementCategoryId =
  | 'goal'
  | 'pages'
  | 'features'
  | 'content'
  | 'users'
  | 'platform'
  | 'timeline'
  | 'budget'
  | 'constraints'
  | 'definition_of_done';

export type QuestionPriority = 'HIGH' | 'MEDIUM' | 'LOW';

export type ExtractionMode = 'rules' | 'gemini';

export interface SourceSpan {
  /** Inclusive start character offset into the source message. */
  start: number;
  /** Exclusive end character offset into the source message. */
  end: number;
  /** Exact verbatim substring matching sourceText.slice(start, end). */
  quote: string;
}

export interface ClientReply {
  id: string;
  label: string;
  text: string;
  receivedAt: string;
}

export interface VagueFinding {
  id: string;
  term: string;
  quote: string;
  start: number;
  end: number;
  category: RequirementCategoryId | 'general';
  reason: string;
  suggestion: string;
  sourceId?: string;
  sourceLabel?: string;
}

export interface ContradictionAlert {
  id: string;
  severity: 'HIGH' | 'MEDIUM';
  kind:
    | 'deadline_conflict'
    | 'budget_conflict'
    | 'page_count_conflict'
    | 'scope_vs_timeline'
    | 'simplicity_vs_scope'
    | 'budget_vs_scope'
    | 'content_conflict';
  title: string;
  explanation: string;
  quoteA: string;
  sourceA: string;
  quoteB: string;
  sourceB: string;
  suggestedQuestion: string;
  resolved: boolean;
}

export interface RequirementItem {
  id: string;
  category: RequirementCategoryId;
  label: string;
  statement: string;
  status: RequirementStatus;
  originalStatus?: RequirementStatus;
  sourceQuote: string | null;
  sourceId?: string;
  sourceLabel?: string;
  quoteSpan: SourceSpan | null;
  quoteVerified: boolean;
  validationNote: string | null;
  isManuallyEdited: boolean;
}

export interface ClientQuestion {
  id: string;
  priority: QuestionPriority;
  category: RequirementCategoryId;
  relatedRequirementId: string;
  question: string;
  whyWeAsk: string;
  included: boolean;
  isManuallyEdited: boolean;
}

export interface ChecklistItem {
  id: string;
  label: string;
  category: RequirementCategoryId;
  relatedRequirementId: string | null;
  status: RequirementStatus;
  done: boolean;
  isCustom: boolean;
}

export interface ActivityEntry {
  id: string;
  timestamp: string;
  message: string;
}

export interface BriefProject {
  id: string;
  title: string;
  rawRequest: string;
  replies: ClientReply[];
  summary: string;
  extractionMode: ExtractionMode;
  extractionModel?: string | null;
  extractionFallbackUsed?: boolean;
  requirements: RequirementItem[];
  vagueFindings: VagueFinding[];
  contradictions: ContradictionAlert[];
  questions: ClientQuestion[];
  checklist: ChecklistItem[];
  activityLog: ActivityEntry[];
  humanReviewed: boolean;
  humanReviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ValidationStats {
  confirmedCount: number;
  unclearCount: number;
  missingCount: number;
  downgradedCount: number;
  vagueCount: number;
  openContradictionCount: number;
  highPriorityQuestionCount: number;
  includedQuestionCount: number;
  completedChecklistCount: number;
  totalChecklistCount: number;
  replyCount: number;
}
