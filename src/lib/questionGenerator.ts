import { CATEGORY_MAP } from '../config/requirementCategories.ts';
import type {
  ClientQuestion,
  ContradictionAlert,
  QuestionPriority,
  RequirementItem,
  VagueFinding,
} from '../types/brief.ts';

const PRIORITY_ORDER: Record<QuestionPriority, number> = {
  HIGH: 0,
  MEDIUM: 1,
  LOW: 2,
};

function computePriority(item: RequirementItem): QuestionPriority {
  const def = CATEGORY_MAP[item.category];
  if (item.status === 'UNCLEAR' && def.essential) {
    return 'HIGH';
  }
  return def.defaultPriority;
}

/**
 * Generates prioritised client questions for every UNCLEAR/MISSING requirement
 * and every unresolved contradiction alert, with a concise "Why we ask" explanation.
 */
export function generateClientQuestions(
  requirements: RequirementItem[],
  vagueFindings: VagueFinding[],
  contradictions: ContradictionAlert[] = []
): ClientQuestion[] {
  const questions: ClientQuestion[] = [];

  for (const conflict of contradictions) {
    if (conflict.resolved) continue;
    questions.push({
      id: `q-${conflict.id}`,
      priority: 'HIGH',
      category:
        conflict.kind === 'budget_conflict' || conflict.kind === 'budget_vs_scope'
          ? 'budget'
          : conflict.kind === 'deadline_conflict' || conflict.kind === 'scope_vs_timeline'
            ? 'timeline'
            : conflict.kind === 'page_count_conflict'
              ? 'pages'
              : conflict.kind === 'content_conflict'
                ? 'content'
                : 'features',
      relatedRequirementId: conflict.id,
      question: conflict.suggestedQuestion,
      whyWeAsk: `${conflict.title}: conflicting details cause costly rework if not resolved before building.`,
      included: true,
      isManuallyEdited: false,
    });
  }

  for (const item of requirements) {
    if (item.status === 'CONFIRMED') {
      continue;
    }

    const def = CATEGORY_MAP[item.category];
    const priority = computePriority(item);

    if (item.status === 'UNCLEAR' && item.sourceQuote) {
      const matchingVague = vagueFindings.find(
        (v) =>
          v.category === item.category ||
          (item.quoteSpan && v.start >= item.quoteSpan.start && v.end <= item.quoteSpan.end)
      );

      const question = def.unclearQuestionTemplate(item.sourceQuote);
      const whyWeAsk = matchingVague
        ? `${matchingVague.reason} ${def.whyWeAsk}`
        : def.whyWeAsk;

      questions.push({
        id: `q-${item.category}`,
        priority,
        category: item.category,
        relatedRequirementId: item.id,
        question,
        whyWeAsk,
        included: true,
        isManuallyEdited: false,
      });
    } else {
      questions.push({
        id: `q-${item.category}`,
        priority,
        category: item.category,
        relatedRequirementId: item.id,
        question: def.missingQuestion,
        whyWeAsk: def.whyWeAsk,
        included: true,
        isManuallyEdited: false,
      });
    }
  }

  return questions.sort((a, b) => {
    const orderDiff = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
    if (orderDiff !== 0) return orderDiff;
    return a.category.localeCompare(b.category);
  });
}
