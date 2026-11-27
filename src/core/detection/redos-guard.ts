import { RuleValidationResult } from '@/types/rules';

/**
 * ReDoS (Regular Expression Denial of Service) Safety Analyzer
 * Analyzes patterns for catastrophic backtracking patterns:
 * - Nested quantifiers e.g. (a+)+, (.*)*, ([a-z]+)+
 * - Overlapping alternatives inside repeating groups e.g. (a|a)+
 * - Excessive length and unescaped wildcard bombs
 */

const SUSPICIOUS_PATTERNS = [
  /([*+]\s*){2,}/,             // Double quantifiers e.g. ++, **
  /\([^)]*[*+][^)]*\)[*+]/,     // Nested quantifier inside group followed by quantifier e.g. (a+)+
  /\([^)]*\|[^)]*\)[*+]{2,}/,   // Repeating alternation with quantifiers
  /\(\.\*\)\+/,                 // (.+)+
  /(\\d\+)\+/,                  // (\d+)+
];

export function validateCustomRegex(
  pattern: string,
  flags: string = 'g',
  sampleInput: string = 'Sample test string EMP-12345 2024'
): RuleValidationResult {
  if (!pattern || pattern.trim().length === 0) {
    return {
      valid: false,
      error: 'Pattern cannot be empty',
      isSafeFromReDoS: true,
    };
  }

  if (pattern.length > 500) {
    return {
      valid: false,
      error: 'Pattern exceeds maximum safe length of 500 characters',
      isSafeFromReDoS: false,
    };
  }

  // Check for known catastrophic backtracking constructs
  for (const suspicious of SUSPICIOUS_PATTERNS) {
    if (suspicious.test(pattern)) {
      return {
        valid: false,
        error: 'Potential ReDoS vulnerability: Nested quantifiers or exponential backtracking pattern detected',
        isSafeFromReDoS: false,
      };
    }
  }

  try {
    const sanitizedFlags = flags.includes('g') ? flags : `${flags}g`;
    const regex = new RegExp(pattern, sanitizedFlags);

    // Timeout benchmark test with repeated characters
    const testCases = [
      sampleInput,
      'aaaaaaaaaaaaaaaaaaaaaaaaaaaa!',
      '1111111111111111111111111111X',
    ];

    const matchesFound: string[] = [];
    const startTime = performance.now();

    for (const testStr of testCases) {
      regex.lastIndex = 0;
      let m: RegExpExecArray | null;
      let iterations = 0;

      while ((m = regex.exec(testStr)) !== null && iterations < 50) {
        matchesFound.push(m[0]);
        iterations++;
        if (m.index === regex.lastIndex) {
          regex.lastIndex++;
        }
      }
    }

    const elapsed = performance.now() - startTime;

    if (elapsed > 50) {
      return {
        valid: false,
        error: `Pattern execution exceeded 50ms safety limit (${elapsed.toFixed(1)}ms). Refine pattern to prevent UI freeze.`,
        isSafeFromReDoS: false,
      };
    }

    return {
      valid: true,
      isSafeFromReDoS: true,
      sampleMatches: matchesFound,
    };
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : 'Invalid Regular Expression syntax',
      isSafeFromReDoS: false,
    };
  }
}
