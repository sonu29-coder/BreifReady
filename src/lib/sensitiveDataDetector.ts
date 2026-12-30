export type SensitiveKind =
  | 'api_key'
  | 'password'
  | 'card_number'
  | 'email'
  | 'phone';

export interface SensitiveFinding {
  id: string;
  kind: SensitiveKind;
  label: string;
  match: string;
  start: number;
  end: number;
  replacement: string;
}

interface SensitiveRule {
  kind: SensitiveKind;
  label: string;
  pattern: RegExp;
  replacement: string;
  validate?: (value: string) => boolean;
}

function looksLikePaymentCard(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) return false;
  // Luhn check reduces false positives on plain order/reference numbers
  let sum = 0;
  let alternate = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let n = parseInt(digits[i], 10);
    if (alternate) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alternate = !alternate;
  }
  return sum % 10 === 0;
}

const SENSITIVE_RULES: SensitiveRule[] = [
  {
    kind: 'api_key',
    label: 'Possible API key / token',
    pattern: /\b(?:AIza[0-9A-Za-z_-]{20,}|sk-[0-9A-Za-z_-]{20,}|ghp_[0-9A-Za-z]{20,}|xox[baprs]-[0-9A-Za-z-]{15,})\b/g,
    replacement: '[REDACTED API KEY]',
  },
  {
    kind: 'password',
    label: 'Password or secret value',
    pattern: /\b(?:password|passwd|pwd|secret|api[_ ]?key|access[_ ]?token)\s*[:=]\s*[^\s,;]{4,}/gi,
    replacement: '[REDACTED SECRET]',
  },
  {
    kind: 'card_number',
    label: 'Possible payment card number',
    pattern: /\b(?:\d[ -]*?){13,19}\b/g,
    replacement: '[REDACTED CARD]',
    validate: looksLikePaymentCard,
  },
  {
    kind: 'email',
    label: 'Email address',
    pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    replacement: '[REDACTED EMAIL]',
  },
  {
    kind: 'phone',
    label: 'Phone number',
    pattern: /(?:(?:\+\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?|\d{2,4}[\s.-]?)\d{3,4}[\s.-]?\d{3,4})\b/g,
    replacement: '[REDACTED PHONE]',
    validate: (value) => {
      const digits = value.replace(/\D/g, '');
      // Avoid flagging dates like 2027-02-15 or short numbers
      if (/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) return false;
      return digits.length >= 10 && digits.length <= 15;
    },
  },
];

/**
 * Scans pasted text locally for common sensitive details (zero network calls).
 * Deduplicates overlapping matches, preferring higher-risk rules first.
 */
export function detectSensitiveDetails(text: string): SensitiveFinding[] {
  if (!text) return [];

  const accepted: SensitiveFinding[] = [];

  for (const rule of SENSITIVE_RULES) {
    rule.pattern.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = rule.pattern.exec(text)) !== null) {
      const raw = match[0];
      const start = match.index;
      const end = start + raw.length;
      if (end <= start) continue;
      if (rule.validate && !rule.validate(raw)) continue;

      const overlaps = accepted.some((f) => start < f.end && end > f.start);
      if (overlaps) continue;

      accepted.push({
        id: `sens-${rule.kind}-${start}-${end}`,
        kind: rule.kind,
        label: rule.label,
        match: raw,
        start,
        end,
        replacement: rule.replacement,
      });

      if (raw.length === 0) {
        rule.pattern.lastIndex += 1;
      }
    }
  }

  return accepted.sort((a, b) => a.start - b.start);
}

/**
 * Replaces every detected sensitive match with a clean redaction placeholder.
 */
export function redactSensitiveDetails(text: string): {
  redactedText: string;
  count: number;
} {
  const findings = detectSensitiveDetails(text);
  if (findings.length === 0) {
    return { redactedText: text, count: 0 };
  }

  let out = '';
  let cursor = 0;
  for (const finding of findings) {
    out += text.slice(cursor, finding.start);
    out += finding.replacement;
    cursor = finding.end;
  }
  out += text.slice(cursor);

  return { redactedText: out, count: findings.length };
}
