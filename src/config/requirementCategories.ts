import type { QuestionPriority, RequirementCategoryId } from '../types/brief.ts';

export interface CategoryDefinition {
  id: RequirementCategoryId;
  label: string;
  essential: boolean;
  defaultPriority: QuestionPriority;
  missingQuestion: string;
  unclearQuestionTemplate: (quote: string) => string;
  whyWeAsk: string;
  checklistPrefix: string;
}

export const REQUIREMENT_CATEGORIES: CategoryDefinition[] = [
  {
    id: 'goal',
    label: 'Project Goal & Scope',
    essential: true,
    defaultPriority: 'HIGH',
    missingQuestion: 'What is the main goal of this project, and what specific outcome should it achieve?',
    unclearQuestionTemplate: (quote) =>
      `You mentioned "${quote}". Can you clarify the exact type of project, its main goal, and the style or direction you expect?`,
    whyWeAsk: 'Clear goals prevent building the wrong product or mismatching visual expectations.',
    checklistPrefix: 'Confirm project goal and scope',
  },
  {
    id: 'pages',
    label: 'Pages / Screens',
    essential: true,
    defaultPriority: 'HIGH',
    missingQuestion: 'Which exact pages or screens need to be included (for example: Home, About, Contact, Pricing, Login)?',
    unclearQuestionTemplate: (quote) =>
      `Regarding "${quote}", which specific pages or screens should be included and what is the total count?`,
    whyWeAsk: 'Page and screen count directly drives design effort, navigation structure, and schedule.',
    checklistPrefix: 'Confirm required pages / screens',
  },
  {
    id: 'features',
    label: 'Features & Functionality',
    essential: true,
    defaultPriority: 'HIGH',
    missingQuestion: 'What specific features or user actions are required (for example: contact form, search, login, payments, admin panel)?',
    unclearQuestionTemplate: (quote) =>
      `Regarding "${quote}", can you list each required feature and briefly describe how it should behave?`,
    whyWeAsk: 'Ambiguous feature scope is the main cause of rework and unexpected build effort.',
    checklistPrefix: 'Confirm feature list and behaviour',
  },
  {
    id: 'timeline',
    label: 'Deadline & Timeline',
    essential: true,
    defaultPriority: 'HIGH',
    missingQuestion: 'What is your target launch date or deadline, and are there any fixed milestones along the way?',
    unclearQuestionTemplate: (quote) =>
      `You mentioned "${quote}". What exact calendar date or number of weeks do you need this completed by?`,
    whyWeAsk: 'Subjective urgency means different things to different people; a firm date aligns delivery planning.',
    checklistPrefix: 'Confirm target deadline and milestones',
  },
  {
    id: 'definition_of_done',
    label: 'Definition of Done',
    essential: true,
    defaultPriority: 'HIGH',
    missingQuestion: 'How will we confirm the project is complete (for example: deployed live, forms tested, client sign-off, source code handover)?',
    unclearQuestionTemplate: (quote) =>
      `Regarding "${quote}", what specific checks or deliverables must be met for you to mark this project complete?`,
    whyWeAsk: 'Agreed completion criteria prevent open-ended revisions and disputes at handover.',
    checklistPrefix: 'Confirm acceptance criteria and handover',
  },
  {
    id: 'content',
    label: 'Content & Assets',
    essential: true,
    defaultPriority: 'MEDIUM',
    missingQuestion: 'Who will provide the text, images, logo, and branding assets, and when will they be ready?',
    unclearQuestionTemplate: (quote) =>
      `Regarding "${quote}", will all final copy, images, and brand assets be supplied before work starts, or do they still need to be created?`,
    whyWeAsk: 'Missing copy or images frequently stall development and delay launch dates.',
    checklistPrefix: 'Confirm content and asset ownership',
  },
  {
    id: 'platform',
    label: 'Platform & Devices',
    essential: true,
    defaultPriority: 'MEDIUM',
    missingQuestion: 'Which platforms and devices must be supported (desktop web, mobile web, iOS, Android, specific CMS or stack)?',
    unclearQuestionTemplate: (quote) =>
      `Regarding "${quote}", which exact devices, browsers, or platforms must be supported?`,
    whyWeAsk: 'Platform choices determine technical constraints, layout work, and testing scope.',
    checklistPrefix: 'Confirm target platforms and devices',
  },
  {
    id: 'budget',
    label: 'Budget',
    essential: false,
    defaultPriority: 'MEDIUM',
    missingQuestion: 'Do you have a target budget range or spending limit for this project?',
    unclearQuestionTemplate: (quote) =>
      `You mentioned "${quote}". What specific budget range are you planning for?`,
    whyWeAsk: 'Knowing the budget early keeps proposed solutions realistic and avoids wasted quoting time.',
    checklistPrefix: 'Confirm budget range',
  },
  {
    id: 'users',
    label: 'Target Users',
    essential: false,
    defaultPriority: 'LOW',
    missingQuestion: 'Who are the primary users of this project, and what is the main task they need to complete?',
    unclearQuestionTemplate: (quote) =>
      `Regarding "${quote}", can you describe the specific user group and how they will use this?`,
    whyWeAsk: 'Understanding the audience shapes usability, content clarity, and workflow priorities.',
    checklistPrefix: 'Confirm target audience',
  },
  {
    id: 'constraints',
    label: 'Constraints & References',
    essential: false,
    defaultPriority: 'LOW',
    missingQuestion: 'Are there any technical, hosting, accessibility, compliance, or brand constraints we must follow?',
    unclearQuestionTemplate: (quote) =>
      `Regarding "${quote}", can you specify any concrete standards, examples, or technical limits we need to meet?`,
    whyWeAsk: 'Uncovering constraints up front prevents costly redesigns or technical incompatibilities later.',
    checklistPrefix: 'Confirm technical and brand constraints',
  },
];

export const CATEGORY_MAP: Record<RequirementCategoryId, CategoryDefinition> =
  REQUIREMENT_CATEGORIES.reduce(
    (acc, category) => {
      acc[category.id] = category;
      return acc;
    },
    {} as Record<RequirementCategoryId, CategoryDefinition>
  );
