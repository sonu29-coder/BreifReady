import type { RequirementItem, RequirementStatus, VagueFinding } from '../types/brief.ts';

export interface HighlightSegment {
  start: number;
  end: number;
  text: string;
  kind: 'plain' | 'confirmed' | 'unclear' | 'vague';
  requirementIds: string[];
  vagueFinding: VagueFinding | null;
}

/**
 * Splits `rawRequest` into non-overlapping contiguous segments covering the exact
 * full text (invariant: segments.map(s => s.text).join('') === rawRequest).
 * Priority order when spans overlap: confirmed/unclear requirement quote > vague term > plain.
 */
export function buildSourceSegments(
  rawRequest: string,
  requirements: RequirementItem[],
  vagueFindings: VagueFinding[]
): HighlightSegment[] {
  if (!rawRequest) return [];

  const boundaries = new Set<number>([0, rawRequest.length]);

  const validReqs = requirements.filter(
    (r) =>
      r.status !== 'MISSING' &&
      r.quoteVerified &&
      r.quoteSpan !== null &&
      r.quoteSpan.start >= 0 &&
      r.quoteSpan.end <= rawRequest.length &&
      r.quoteSpan.end > r.quoteSpan.start
  );

  for (const req of validReqs) {
    boundaries.add(req.quoteSpan!.start);
    boundaries.add(req.quoteSpan!.end);
  }

  for (const vague of vagueFindings) {
    if (vague.start >= 0 && vague.end <= rawRequest.length && vague.end > vague.start) {
      boundaries.add(vague.start);
      boundaries.add(vague.end);
    }
  }

  const points = [...boundaries].sort((a, b) => a - b);
  const rawSegments: HighlightSegment[] = [];

  for (let i = 0; i < points.length - 1; i += 1) {
    const start = points[i];
    const end = points[i + 1];
    if (end <= start) continue;

    const coveringReqs = validReqs.filter(
      (r) => r.quoteSpan!.start <= start && r.quoteSpan!.end >= end
    );
    const coveringVague =
      vagueFindings.find((v) => v.start <= start && v.end >= end) ?? null;

    let kind: HighlightSegment['kind'] = 'plain';
    const statuses: RequirementStatus[] = coveringReqs.map((r) => r.status);

    if (coveringVague) {
      // Keep vague phrases visibly highlighted even inside a larger unclear quote
      kind = 'vague';
    } else if (statuses.includes('UNCLEAR')) {
      kind = 'unclear';
    } else if (statuses.includes('CONFIRMED')) {
      kind = 'confirmed';
    }

    rawSegments.push({
      start,
      end,
      text: rawRequest.slice(start, end),
      kind,
      requirementIds: coveringReqs.map((r) => r.id),
      vagueFinding: coveringVague,
    });
  }

  return rawSegments;
}
