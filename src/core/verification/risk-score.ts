import { PIIEntity, PIICategory } from '@/types/pii';

const CATEGORY_WEIGHTS: Record<PIICategory, number> = {
  credit_card: 25,
  aadhaar: 22,
  pan: 18,
  passport: 20,
  person: 14,
  family_info: 12,
  medical_info: 16,
  address: 14,
  dob: 12,
  phone: 12,
  email: 10,
  employee_id: 10,
  organization: 8,
  education: 7,
  ipv4: 8,
  ipv6: 8,
  custom: 10,
};

export function calculateRiskScore(entities: PIIEntity[]): number {
  if (entities.length === 0) {
    return 0;
  }

  let totalRawScore = 0;

  for (const entity of entities) {
    const weight = CATEGORY_WEIGHTS[entity.category] || 10;
    const confidenceMultiplier =
      entity.confidence === 'high' ? 1.0 : entity.confidence === 'medium' ? 0.75 : 0.5;

    totalRawScore += weight * confidenceMultiplier;
  }

  const normalized = Math.min(100, Math.round(100 * (1 - Math.exp(-totalRawScore / 45))));
  return Math.max(0, normalized);
}
