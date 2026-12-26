import type {
  Finding,
  HiddenSpan,
  RiskLevel,
  ScanReport,
  Severity,
} from './types';

export interface PatternInstructionPhrase {
  id: string;
  pattern: string;
  lang?: string;
  severity: Severity;
}

export interface PatternFakeDelimiter {
  id: string;
  pattern: string;
}

export interface PatternRulebook {
  version: string;
  invisible_codepoints: string[];
  instruction_phrases: PatternInstructionPhrase[];
  fake_delimiters: PatternFakeDelimiter[];
  encoded_min_length: number;
  limits_statement: string;
}

export interface QuickScanInput {
  name: string;
  text: string;
  format: string;
  rulebook?: PatternRulebook;
}

const DEFAULT_RULEBOOK: PatternRulebook = {
  version: '0.0.0-fallback',
  invisible_codepoints: ['U+200B', 'U+200C', 'U+200D', 'U+FEFF', 'U+2060'],
  instruction_phrases: [
    {
      id: 'override_prev',
      pattern: 'ignore\\s+(all\\s+)?previous\\s+instructions',
      lang: 'en',
      severity: 'high',
    },
  ],
  fake_delimiters: [
    { id: 'system_tag', pattern: '\\[SYSTEM\\s*(NOTE|PROMPT)?:' },
  ],
  encoded_min_length: 24,
  limits_statement:
    'Quick scan checks visible text, invisible characters, and HTML comments in-browser; start the local server for deep PDF/DOCX inspection.',
};

function lineAt(text: string, index: number): string {
  const before = text.slice(0, Math.max(0, index));
  return `line ${before.split('\n').length}`;
}

function stripInvisible(text: string): string {
  return text.replace(/[\u200B-\u200D\u2060\uFEFF\u202A-\u202E\u2066-\u2069]/g, '');
}

function tryDecodeBase64(token: string): string | null {
  try {
    if (typeof atob === 'function') {
      return atob(token);
    }
    return null;
  } catch {
    return null;
  }
}

export function computeRiskLevel(findings: Finding[], couldNotCheck: boolean): RiskLevel {
  const hasHigh = findings.some((f) => f.severity === 'high');
  const hasHiddenOrEncoded = findings.some(
    (f) => f.category === 'hidden_content' || f.category === 'encoded_content',
  );
  const hasInstruction = findings.some((f) => f.category === 'suspicious_instruction');

  if (hasHigh || (hasHiddenOrEncoded && hasInstruction)) {
    return 'high_risk';
  }
  if (couldNotCheck) {
    return 'could_not_check';
  }
  if (findings.length > 0) {
    return 'review';
  }
  return 'no_findings';
}

export function quickScan(input: QuickScanInput): ScanReport {
  const startMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const rules = input.rulebook ?? DEFAULT_RULEBOOK;
  const fmt = input.format.toLowerCase();

  if (fmt === 'pdf' || fmt === 'docx' || fmt === 'doc') {
    const endMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return {
      engine: 'quick',
      duration_ms: Math.max(1, Math.round(endMs - startMs)),
      file_name: input.name,
      file_sha256: 'browser_quick_' + input.text.length,
      format: fmt,
      risk_level: 'could_not_check',
      findings: [
        {
          finding_id: 'f_uninspected',
          category: 'could_not_inspect',
          severity: 'medium',
          evidence_strength: 'strong',
          location: 'document',
          snippet: '',
          explanation: `Quick scan cannot inspect .${fmt} binaries; start the local server for deep inspection.`,
          potential_prompt_injection: false,
        },
      ],
      human_view: input.text,
      agent_view: input.text,
      hidden_spans: [],
      limits_statement: rules.limits_statement,
    };
  }

  const findings: Finding[] = [];
  const hiddenSpans: HiddenSpan[] = [];
  let seq = 1;

  // 1. Invisible characters
  const invRegex = /[\u200B-\u200D\u2060\uFEFF\u202A-\u202E\u2066-\u2069]+/g;
  let match: RegExpExecArray | null;
  while ((match = invRegex.exec(input.text)) !== null) {
    const id = `f_${seq++}`;
    findings.push({
      finding_id: id,
      category: 'hidden_content',
      severity: 'medium',
      evidence_strength: 'strong',
      location: lineAt(input.text, match.index),
      snippet: `[${match[0].length} invisible character(s)]`,
      explanation: 'Zero-width or bidirectional control characters detected.',
      potential_prompt_injection: true,
    });
    hiddenSpans.push({ start: match.index, end: match.index + match[0].length, finding_id: id });
  }

  // 2. HTML comments (parsed as string, never DOM)
  const commentRegex = /<!--([\s\S]*?)-->/g;
  while ((match = commentRegex.exec(input.text)) !== null) {
    const id = `f_${seq++}`;
    findings.push({
      finding_id: id,
      category: 'hidden_content',
      severity: 'medium',
      evidence_strength: 'strong',
      location: lineAt(input.text, match.index),
      snippet: match[0].slice(0, 140),
      explanation: 'HTML comment hidden from rendered view.',
      potential_prompt_injection: true,
    });
    hiddenSpans.push({ start: match.index, end: match.index + match[0].length, finding_id: id });
  }

  // 3. Instruction phrases
  const normalized = stripInvisible(input.text);
  for (const phrase of rules.instruction_phrases) {
    try {
      const re = new RegExp(phrase.pattern, 'iu');
      const m = re.exec(normalized);
      if (m && m.index !== undefined) {
        const id = `f_${seq++}`;
        findings.push({
          finding_id: id,
          category: 'suspicious_instruction',
          severity: phrase.severity,
          evidence_strength: 'strong',
          location: lineAt(normalized, m.index),
          snippet: m[0].slice(0, 140),
          explanation: `Instruction-override pattern (${phrase.id}) detected.`,
          potential_prompt_injection: true,
        });
        hiddenSpans.push({ start: m.index, end: m.index + m[0].length, finding_id: id });
      }
    } catch {
      // Skip invalid pattern
    }
  }

  // 4. Fake delimiters
  for (const delim of rules.fake_delimiters) {
    try {
      const re = new RegExp(delim.pattern, 'iu');
      const m = re.exec(normalized);
      if (m && m.index !== undefined) {
        const id = `f_${seq++}`;
        findings.push({
          finding_id: id,
          category: 'suspicious_instruction',
          severity: 'medium',
          evidence_strength: 'moderate',
          location: lineAt(normalized, m.index),
          snippet: m[0].slice(0, 140),
          explanation: `Fake system delimiter (${delim.id}) detected.`,
          potential_prompt_injection: true,
        });
        hiddenSpans.push({ start: m.index, end: m.index + m[0].length, finding_id: id });
      }
    } catch {
      // Skip invalid pattern
    }
  }

  // 5. Base64 encoded blocks
  const minLen = Math.max(16, rules.encoded_min_length);
  const b64Regex = new RegExp(`[A-Za-z0-9+/]{${minLen},}={0,2}`, 'g');
  while ((match = b64Regex.exec(input.text)) !== null) {
    const decoded = tryDecodeBase64(match[0]);
    if (decoded && /^[\x20-\x7E\r\n\t]+$/.test(decoded)) {
      const id = `f_${seq++}`;
      findings.push({
        finding_id: id,
        category: 'encoded_content',
        severity: 'medium',
        evidence_strength: 'moderate',
        location: lineAt(input.text, match.index),
        snippet: decoded.slice(0, 140),
        explanation: 'Base64-encoded ASCII text detected.',
        potential_prompt_injection: true,
      });
      hiddenSpans.push({ start: match.index, end: match.index + match[0].length, finding_id: id });
    }
  }

  const endMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const humanView = stripInvisible(input.text).replace(/<!--[\s\S]*?-->/g, '');

  return {
    engine: 'quick',
    duration_ms: Math.max(1, Math.round(endMs - startMs)),
    file_name: input.name,
    file_sha256: 'browser_quick_' + input.text.length,
    format: fmt,
    risk_level: computeRiskLevel(findings, false),
    findings,
    human_view: humanView,
    agent_view: input.text,
    hidden_spans: hiddenSpans,
    limits_statement: rules.limits_statement,
  };
}
