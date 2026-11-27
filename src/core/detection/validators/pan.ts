/**
 * Indian PAN (Permanent Account Number) Validator
 * Format: 5 Letters, 4 Digits, 1 Letter (e.g. ABCDE1234F)
 * 4th Character represents entity status:
 * P (Individual), C (Company), H (HUF), A (AOP), T (Trust),
 * B (BOI), L (Local Authority), J (Artificial Juridical Person),
 * G (Government), F (Firm/LLP)
 */

export const PAN_ENTITY_TYPES: Record<string, string> = {
  P: 'Individual',
  C: 'Company',
  H: 'Hindu Undivided Family (HUF)',
  A: 'Association of Persons (AOP)',
  T: 'Trust',
  B: 'Body of Individuals (BOI)',
  L: 'Local Authority',
  J: 'Artificial Juridical Person',
  G: 'Government',
  F: 'Firm / LLP',
};

export interface PANValidationResult {
  valid: boolean;
  entityType?: string;
  reason?: string;
}

export function validatePAN(pan: string): PANValidationResult {
  const upper = pan.trim().toUpperCase();

  if (!/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(upper)) {
    return {
      valid: false,
      reason: 'Does not match standard 10-character PAN pattern (AAAAA9999A)',
    };
  }

  const fourthChar = upper.charAt(3);
  const entityType = PAN_ENTITY_TYPES[fourthChar];

  if (!entityType) {
    return {
      valid: false,
      reason: `Invalid 4th character '${fourthChar}'. Must correspond to an official Income Tax entity code.`,
    };
  }

  return {
    valid: true,
    entityType,
    reason: `Valid PAN format for entity type: ${entityType}`,
  };
}
