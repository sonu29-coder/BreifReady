import { CATEGORY_MAP } from '../config/requirementCategories.ts';
import type { BriefProject } from '../types/brief.ts';

export interface BriefReadiness {
  score: number;
  level: 'low' | 'medium' | 'high';
  label: string;
  advice: string;
  essentialConfirmed: number;
  essentialTotal: number;
  conflictPenalty: number;
}

/**
 * Computes a transparent 0–100% readiness score strictly from verified
 * quote-backed requirements and open mixed-message conflicts.
 * Never invents effort, hour, or cost estimates.
 */
export function computeBriefReadiness(brief: BriefProject): BriefReadiness {
  let earnedWeight = 0;
  let totalWeight = 0;
  let essentialConfirmed = 0;
  let essentialTotal = 0;

  for (const req of brief.requirements) {
    const isEssential = CATEGORY_MAP[req.category]?.essential ?? false;
    const weight = isEssential ? 12 : 5;
    totalWeight += weight;

    if (isEssential) {
      essentialTotal += 1;
      if (req.status === 'CONFIRMED') essentialConfirmed += 1;
    }

    if (req.status === 'CONFIRMED') {
      earnedWeight += weight;
    } else if (req.status === 'UNCLEAR') {
      // Partial credit only because the client mentioned the topic
      earnedWeight += weight * 0.25;
    }
  }

  const baseScore = totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 0;
  const openConflicts = brief.contradictions.filter((c) => !c.resolved).length;
  const conflictPenalty = Math.min(openConflicts * 15, 45);
  const score = Math.max(0, Math.min(100, baseScore - conflictPenalty));

  if (openConflicts > 0) {
    return {
      score,
      level: score >= 50 ? 'medium' : 'low',
      label: 'Mixed messages open',
      advice: `Sort out ${openConflicts} conflicting detail(s) before quoting or starting work.`,
      essentialConfirmed,
      essentialTotal,
      conflictPenalty,
    };
  }

  if (score >= 80 && essentialConfirmed >= Math.max(1, essentialTotal - 1)) {
    return {
      score,
      level: 'high',
      label: 'Ready to confirm & build',
      advice: 'Core scope looks solid. Do the quick final check before sharing.',
      essentialConfirmed,
      essentialTotal,
      conflictPenalty,
    };
  }

  if (score >= 45) {
    return {
      score,
      level: 'medium',
      label: 'Getting clearer',
      advice: 'Clarify the remaining open points so nothing surprises you later.',
      essentialConfirmed,
      essentialTotal,
      conflictPenalty,
    };
  }

  return {
    score,
    level: 'low',
    label: 'Ask before you build',
    advice: 'Too many key details are open right now. Send the top questions first.',
    essentialConfirmed,
    essentialTotal,
    conflictPenalty,
  };
}
