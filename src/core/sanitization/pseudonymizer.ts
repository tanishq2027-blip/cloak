import { PIICategory } from '@/types/pii';

const CATEGORY_PREFIXES: Record<PIICategory, string> = {
  email: 'EMAIL',
  phone: 'PHONE',
  pan: 'PAN',
  aadhaar: 'AADHAAR',
  credit_card: 'CARD',
  ipv4: 'IPV4',
  ipv6: 'IPV6',
  person: 'PERSON',
  address: 'ADDRESS',
  organization: 'ORG',
  dob: 'DOB',
  medical_info: 'MED',
  employee_id: 'EMP_ID',
  passport: 'PASSPORT',
  family_info: 'FAMILY',
  education: 'EDU',
  custom: 'CUSTOM',
};

export class Pseudonymizer {
  private entityMap: Map<string, string> = new Map();
  private counters: Record<string, number> = {};

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.entityMap.clear();
    this.counters = {};
  }

  /**
   * Deterministically returns a consistent pseudonym for an entity value within its category namespace.
   * If seen before, returns the existing placeholder.
   */
  public getPseudonym(category: PIICategory, value: string): string {
    const normalizedKey = `${category}:::${value.trim().toLowerCase()}`;

    if (this.entityMap.has(normalizedKey)) {
      return this.entityMap.get(normalizedKey)!;
    }

    const prefix = CATEGORY_PREFIXES[category] || 'ENTITY';
    this.counters[category] = (this.counters[category] || 0) + 1;
    const indexStr = String(this.counters[category]).padStart(3, '0');
    const placeholder = `[${prefix}_${indexStr}]`;

    this.entityMap.set(normalizedKey, placeholder);
    return placeholder;
  }
}
