import { PIIEntity, RedactionMode } from '@/types/pii';
import { Pseudonymizer } from './pseudonymizer';

export function getFullMaskTag(category: PIIEntity['category'], ruleName?: string): string {
  switch (category) {
    case 'email':
      return '[EMAIL_REDACTED]';
    case 'phone':
      return '[PHONE_REDACTED]';
    case 'pan':
      return '[PAN_REDACTED]';
    case 'aadhaar':
      return '[AADHAAR_REDACTED]';
    case 'credit_card':
      return '[CARD_REDACTED]';
    case 'ipv4':
    case 'ipv6':
      return '[IP_REDACTED]';
    case 'person':
      return '[PERSON]';
    case 'address':
      return '[ADDRESS]';
    case 'organization':
      return '[ORGANIZATION]';
    case 'dob':
      return '[DOB]';
    case 'medical_info':
      return '[MEDICAL_INFO]';
    case 'employee_id':
      return '[EMPLOYEE_ID]';
    case 'passport':
      return '[PASSPORT]';
    case 'family_info':
      return '[FAMILY_INFO]';
    case 'education':
      return '[EDUCATION]';
    case 'custom':
      return `[${(ruleName || 'CUSTOM').toUpperCase().replace(/[^A-Z0-9]/g, '_')}_REDACTED]`;
    default:
      return '[PII_REDACTED]';
  }
}

export function getPartialMask(entity: PIIEntity): string {
  const val = entity.value.trim();

  switch (entity.category) {
    case 'email': {
      const parts = val.split('@');
      if (parts.length === 2) {
        const username = parts[0];
        const domain = parts[1];
        if (username.length <= 2) {
          return `${username.charAt(0)}*@${domain}`;
        }
        return `${username.charAt(0)}${'*'.repeat(Math.min(username.length - 2, 4))}${username.slice(-1)}@${domain}`;
      }
      return '[EMAIL_MASKED]';
    }

    case 'credit_card': {
      const digits = val.replace(/\D/g, '');
      const last4 = digits.slice(-4);
      return `XXXX-XXXX-XXXX-${last4}`;
    }

    case 'aadhaar': {
      const digits = val.replace(/[\s-]/g, '');
      const last4 = digits.slice(-4);
      return `XXXX-XXXX-${last4}`;
    }

    case 'pan': {
      if (val.length === 10) {
        return `${val.slice(0, 2)}XXXXX${val.slice(-2)}`;
      }
      return `${val.slice(0, 2)}***${val.slice(-2)}`;
    }

    case 'phone': {
      const digits = val.replace(/\D/g, '');
      const last4 = digits.slice(-4);
      if (val.startsWith('+91')) {
        return `+91 ****** ${last4}`;
      }
      return `******${last4}`;
    }

    case 'ipv4': {
      const octets = val.split('.');
      if (octets.length === 4) {
        return `${octets[0]}.${octets[1]}.*.*`;
      }
      return `${val.slice(0, 4)}.*.*`;
    }

    case 'ipv6': {
      const segments = val.split(':');
      if (segments.length >= 2) {
        return `${segments[0]}:${segments[1]}:****::****`;
      }
      return `${val.slice(0, 4)}:****::****`;
    }

    case 'person':
    case 'family_info': {
      const words = val.split(/\s+/);
      return words.map((w) => (w.length > 1 ? `${w[0]}${'*'.repeat(Math.min(w.length - 1, 4))}` : '*')).join(' ');
    }

    case 'dob': {
      const yearMatch = val.match(/\b(19|20)\d{2}\b/);
      return yearMatch ? `**/**/${yearMatch[0]}` : '**/****';
    }

    case 'address': {
      const parts = val.split(',');
      if (parts.length >= 2) {
        return `[AREA_MASKED], ${parts[parts.length - 1].trim()}`;
      }
      return '[ADDRESS_MASKED]';
    }

    case 'employee_id':
    case 'passport': {
      if (val.length <= 4) return '*'.repeat(val.length);
      return `${val.slice(0, 2)}${'*'.repeat(Math.max(val.length - 4, 3))}${val.slice(-2)}`;
    }

    case 'organization':
    case 'medical_info':
    case 'education':
    case 'custom':
    default: {
      if (val.length <= 4) {
        return '*'.repeat(val.length);
      }
      return `${val.slice(0, 2)}${'*'.repeat(Math.max(val.length - 4, 3))}${val.slice(-2)}`;
    }
  }
}

export interface SanitizationOutput {
  sanitizedText: string;
  processedEntities: PIIEntity[];
}

export function sanitizeDocument(
  text: string,
  entities: PIIEntity[],
  mode: RedactionMode,
  excludedIds: Set<string> = new Set()
): SanitizationOutput {
  const pseudonymizer = new Pseudonymizer();
  const processedEntities: PIIEntity[] = [];

  // Sort entities from right to left (descending by startIndex) so replacing substrings does not invalidate earlier offsets
  const sorted = [...entities].sort((a, b) => b.startIndex - a.startIndex);

  let resultText = text;

  for (const entity of sorted) {
    if (excludedIds.has(entity.id) || entity.excluded) {
      processedEntities.unshift({
        ...entity,
        excluded: true,
      });
      continue;
    }

    let replacement = '';

    switch (mode) {
      case 'full_mask':
        replacement = getFullMaskTag(entity.category, entity.ruleName);
        break;
      case 'partial_mask':
        replacement = getPartialMask(entity);
        break;
      case 'pseudonymize':
        replacement = pseudonymizer.getPseudonym(entity.category, entity.value);
        break;
    }

    // Replace span in text
    resultText =
      resultText.slice(0, entity.startIndex) +
      replacement +
      resultText.slice(entity.endIndex);

    processedEntities.unshift({
      ...entity,
      replacement,
      excluded: false,
    });
  }

  return {
    sanitizedText: resultText,
    processedEntities,
  };
}
