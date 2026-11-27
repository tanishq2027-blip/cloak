import { isValidLuhn } from './validators/luhn';
import { isValidAadhaar } from './validators/verhoeff';
import { validatePAN } from './validators/pan';
import { isValidIPv4, isValidIPv6 } from './validators/ip';
import { PIIEntity } from '@/types/pii';

export interface RawMatch {
  category: PIIEntity['category'];
  ruleName: string;
  value: string;
  startIndex: number;
  endIndex: number;
  confidence: PIIEntity['confidence'];
  reason: string;
  detectionSource?: PIIEntity['detectionSource'];
  languageHint?: PIIEntity['languageHint'];
  needsReview?: boolean;
  validationDetails?: PIIEntity['validationDetails'];
}

// RFC-compliant email matching
const EMAIL_REGEX = /[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+/g;

// Indian PAN: 5 uppercase letters, 4 digits, 1 uppercase letter
const PAN_REGEX = /\b[A-Z]{5}[0-9]{4}[A-Z]{1}\b/g;

// Aadhaar: 12 digits, often formatted as 4-4-4 with space or hyphen
const AADHAAR_REGEX = /\b[2-9][0-9]{3}[-\s]?[0-9]{4}[-\s]?[0-9]{4}\b/g;

// Credit card: 13-19 digits, optionally spaced or hyphenated every 4 digits
const CREDIT_CARD_REGEX = /\b(?:4[0-9]{12}(?:[0-9]{3})?|5[1-5][0-9]{14}|3[47][0-9]{13}|3(?:0[0-5]|[68][0-9])[0-9]{11}|6(?:011|5[0-9]{2})[0-9]{12}|(?:2131|1800|35\d{3})\d{11}|(?:5081|6521|6522)\d{12}|[0-9]{4}[-\s][0-9]{4}[-\s][0-9]{4}[-\s][0-9]{1,7})\b/g;

// Indian Mobile & International Phone:
// E.g. +91 98765 43210, +91-9876543210, 09876543210, 9876543210, +1 (555) 234-5678
const PHONE_REGEX = /(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b|(?:\+\d{1,3}[\s-]?)?\(?\d{2,4}\)?[\s.-]?\d{3,4}[\s.-]?\d{3,4}\b/g;

// IPv4: 4 octets separated by dots
const IPV4_REGEX = /\b(?:\d{1,3}\.){3}\d{1,3}\b/g;

// IPv6: hex colons
const IPV6_REGEX = /\b(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}\b|\b(?:[0-9a-fA-F]{1,4}:)*::(?:[0-9a-fA-F]{1,4}:)*[0-9a-fA-F]{1,4}\b/g;

export function extractEmailMatches(text: string): RawMatch[] {
  const matches: RawMatch[] = [];
  let match: RegExpExecArray | null;

  while ((match = EMAIL_REGEX.exec(text)) !== null) {
    const val = match[0];
    const domain = val.split('@')[1];
    
    // Domain structure validation
    if (domain && domain.includes('.') && !domain.startsWith('.') && !domain.endsWith('.')) {
      const tld = domain.split('.').pop();
      if (tld && tld.length >= 2) {
        matches.push({
          category: 'email',
          ruleName: 'RFC 5322 Email',
          value: val,
          startIndex: match.index,
          endIndex: match.index + val.length,
          confidence: 'high',
          reason: 'Valid RFC-compliant email format and domain syntax',
          validationDetails: { algorithm: 'rfc_email', checksumPassed: true },
        });
      }
    }
  }

  return matches;
}

export function extractPANMatches(text: string): RawMatch[] {
  const matches: RawMatch[] = [];
  let match: RegExpExecArray | null;

  while ((match = PAN_REGEX.exec(text)) !== null) {
    const val = match[0];
    const validation = validatePAN(val);

    if (validation.valid) {
      matches.push({
        category: 'pan',
        ruleName: 'Indian PAN Card',
        value: val,
        startIndex: match.index,
        endIndex: match.index + val.length,
        confidence: 'high',
        reason: validation.reason || 'Verified PAN card number and entity code',
        validationDetails: {
          algorithm: 'pan_structure',
          checksumPassed: true,
          entityTypeHint: validation.entityType,
        },
      });
    }
  }

  return matches;
}

export function extractAadhaarMatches(text: string): RawMatch[] {
  const matches: RawMatch[] = [];
  let match: RegExpExecArray | null;

  while ((match = AADHAAR_REGEX.exec(text)) !== null) {
    const val = match[0];
    const cleaned = val.replace(/[\s-]/g, '');

    // Only accept if passes full Verhoeff D10 checksum
    if (isValidAadhaar(cleaned)) {
      matches.push({
        category: 'aadhaar',
        ruleName: 'Indian Aadhaar (UIDAI)',
        value: val,
        startIndex: match.index,
        endIndex: match.index + val.length,
        confidence: 'high',
        reason: '12-digit Indian Aadhaar verified with Verhoeff D10 checksum',
        validationDetails: {
          algorithm: 'verhoeff',
          checksumPassed: true,
        },
      });
    }
  }

  return matches;
}

export function extractCreditCardMatches(text: string): RawMatch[] {
  const matches: RawMatch[] = [];
  let match: RegExpExecArray | null;

  while ((match = CREDIT_CARD_REGEX.exec(text)) !== null) {
    const val = match[0];
    const cleaned = val.replace(/\D/g, '');

    // Never flag random 16-digit numbers unless they pass Luhn algorithm
    if (isValidLuhn(cleaned)) {
      matches.push({
        category: 'credit_card',
        ruleName: 'Payment Card (Luhn Verified)',
        value: val,
        startIndex: match.index,
        endIndex: match.index + val.length,
        confidence: 'high',
        reason: 'Payment card number verified by Luhn checksum algorithm',
        validationDetails: {
          algorithm: 'luhn',
          checksumPassed: true,
        },
      });
    }
  }

  return matches;
}

export function extractPhoneMatches(text: string): RawMatch[] {
  const matches: RawMatch[] = [];
  PHONE_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = PHONE_REGEX.exec(text)) !== null) {
    const val = match[0];
    const digitsOnly = val.replace(/\D/g, '');
    const endIndex = match.index + val.length;

    // Reject if immediately surrounded by more digits (e.g. prefix of a 16-digit card number)
    const afterChar = text.slice(endIndex, endIndex + 6);
    if (/^[\s-]?\d/.test(afterChar)) {
      continue;
    }

    // Reject 12-digit 4-4-4 Aadhaar-shaped blocks unless preceded by '+' country dialing prefix
    if (!val.trim().startsWith('+') && /^\d{4}[\s-]\d{4}[\s-]\d{4}$/.test(val.trim())) {
      continue;
    }

    // Avoid false positives like year (2024), 4-6 digit codes, or too long IDs
    if (digitsOnly.length >= 10 && digitsOnly.length <= 13) {
      // Check if Indian mobile (10 digits starting with 6,7,8,9)
      const isIndianMobile = /(?:\+?91)?[6-9]\d{9}$/.test(digitsOnly);
      const confidence = isIndianMobile ? 'high' : 'medium';

      matches.push({
        category: 'phone',
        ruleName: isIndianMobile ? 'Indian Mobile Phone' : 'International Phone',
        value: val,
        startIndex: match.index,
        endIndex,
        confidence,
        reason: isIndianMobile
          ? '10-digit Indian mobile number with valid telecom prefix'
          : 'Formatted telephone number matching E.164 dialing standard',
        validationDetails: {
          algorithm: 'phone_format',
          checksumPassed: true,
        },
      });
    }
  }

  return matches;
}

export function extractIPv4Matches(text: string): RawMatch[] {
  const matches: RawMatch[] = [];
  let match: RegExpExecArray | null;

  while ((match = IPV4_REGEX.exec(text)) !== null) {
    const val = match[0];
    if (isValidIPv4(val)) {
      matches.push({
        category: 'ipv4',
        ruleName: 'IPv4 Address',
        value: val,
        startIndex: match.index,
        endIndex: match.index + val.length,
        confidence: 'high',
        reason: 'Standard 4-octet IPv4 address (0-255 range confirmed)',
        validationDetails: {
          algorithm: 'ipv4_range',
          checksumPassed: true,
        },
      });
    }
  }

  return matches;
}

export function extractIPv6Matches(text: string): RawMatch[] {
  const matches: RawMatch[] = [];
  let match: RegExpExecArray | null;

  while ((match = IPV6_REGEX.exec(text)) !== null) {
    const val = match[0];
    if (isValidIPv6(val)) {
      matches.push({
        category: 'ipv6',
        ruleName: 'IPv6 Address',
        value: val,
        startIndex: match.index,
        endIndex: match.index + val.length,
        confidence: 'high',
        reason: 'RFC 4291 compliant 128-bit IPv6 address',
        validationDetails: {
          algorithm: 'ipv6_structure',
          checksumPassed: true,
        },
      });
    }
  }

  return matches;
}
