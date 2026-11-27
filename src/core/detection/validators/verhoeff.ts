/**
 * Verhoeff Algorithm Checksum Validator
 * Used for Indian Aadhaar 12-digit number verification
 */

// Multiplication table d(j,k) based on dihedral group D5
const dTable: number[][] = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];

// Permutation table p(pos, num)
const pTable: number[][] = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];

/**
 * Validates that an Aadhaar number is 12 digits and passes Verhoeff checksum.
 * UIDAI rules: Aadhaar should never start with 0 or 1.
 */
export function isValidAadhaar(aadhaarStr: string): boolean {
  const cleaned = aadhaarStr.replace(/[\s-]/g, '');

  if (cleaned.length !== 12 || !/^\d{12}$/.test(cleaned)) {
    return false;
  }

  // Official UIDAI requirement: Aadhaar cannot start with 0 or 1
  if (cleaned.startsWith('0') || cleaned.startsWith('1')) {
    return false;
  }

  // Reject all repeated digits (e.g. 222222222222)
  if (/^(\d)\1+$/.test(cleaned)) {
    return false;
  }

  let c = 0;
  const reversedArray = cleaned.split('').reverse().map(Number);

  for (let i = 0; i < reversedArray.length; i++) {
    const pVal = pTable[i % 8][reversedArray[i]];
    c = dTable[c][pVal];
  }

  return c === 0;
}
