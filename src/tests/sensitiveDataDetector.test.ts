import { describe, expect, it } from 'vitest';
import {
  detectSensitiveDetails,
  redactSensitiveDetails,
} from '../lib/sensitiveDataDetector.ts';

describe('sensitiveDataDetector', () => {
  it('detects emails, phone numbers, secrets, and API keys without flagging plain dates', () => {
    const sample =
      'Deadline: 2027-02-15. Contact john@example.com or +1 415 555 2671. password=SuperSecret99 and key sk-1234567890abcdefghijklmnop.';
    const findings = detectSensitiveDetails(sample);
    const kinds = findings.map((f) => f.kind);

    expect(kinds).toContain('email');
    expect(kinds).toContain('phone');
    expect(kinds).toContain('password');
    expect(kinds).toContain('api_key');
    expect(findings.some((f) => f.match.includes('2027-02-15'))).toBe(false);
  });

  it('redacts every detected sensitive item cleanly', () => {
    const sample = 'Email me at client@acme.test with password=MyPassword123';
    const { redactedText, count } = redactSensitiveDetails(sample);
    expect(count).toBe(2);
    expect(redactedText).toContain('[REDACTED EMAIL]');
    expect(redactedText).toContain('[REDACTED SECRET]');
    expect(redactedText).not.toContain('client@acme.test');
    expect(redactedText).not.toContain('MyPassword123');
  });

  it('returns empty for clean project requests', () => {
    expect(detectSensitiveDetails('Build a modern website quickly.')).toEqual([]);
  });
});
