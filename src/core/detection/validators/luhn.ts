/**
 * Luhn Algorithm Checksum Validator for Credit Cards
 * Validates that a string of digits passes modulo 10 verification
 */
export function isValidLuhn(cardNumber: string): boolean {
  // Strip non-digit characters (spaces, hyphens)
  const cleaned = cardNumber.replace(/\D/g, '');

  // Standard credit cards are between 13 and 19 digits
  if (cleaned.length < 13 || cleaned.length > 19) {
    return false;
  }

  // Reject numbers where all digits are identical (e.g. 0000000000000000)
  if (/^(\d)\1+$/.test(cleaned)) {
    return false;
  }

  let sum = 0;
  let isAlternate = false;

  // Loop from right to left
  for (let i = cleaned.length - 1; i >= 0; i--) {
    let digit = parseInt(cleaned.charAt(i), 10);

    if (isAlternate) {
      digit *= 2;
      if (digit > 9) {
        digit -= 9;
      }
    }

    sum += digit;
    isAlternate = !isAlternate;
  }

  return sum % 10 === 0;
}
