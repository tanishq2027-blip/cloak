/**
 * IP Address Validators (IPv4 and IPv6)
 */

export function isValidIPv4(ip: string): boolean {
  // Discard trailing periods or non-digits
  const trimmed = ip.trim();

  // Basic structure: 4 numbers separated by dots
  const parts = trimmed.split('.');
  if (parts.length !== 4) {
    return false;
  }

  for (const part of parts) {
    // Empty part or contains non-digits
    if (!part || !/^\d+$/.test(part)) {
      return false;
    }

    // No leading zeroes for numbers > 0 (e.g., '01' is invalid)
    if (part.length > 1 && part.startsWith('0')) {
      return false;
    }

    const num = parseInt(part, 10);
    if (num < 0 || num > 255) {
      return false;
    }
  }

  // Filter out common false positives like version numbers (e.g. 0.0.0.0 is broadcast, but 1.2.3.4 is valid)
  return true;
}

export function isValidIPv6(ip: string): boolean {
  const trimmed = ip.trim().toLowerCase();

  // Max length 39 chars, min length 2 (::)
  if (trimmed.length > 39 || trimmed.length < 2) {
    return false;
  }

  // Count double colons (::) - can only appear at most once
  const doubleColonCount = (trimmed.match(/::/g) || []).length;
  if (doubleColonCount > 1) {
    return false;
  }

  // If starts or ends with colon, must be double colon
  if (trimmed.startsWith(':') && !trimmed.startsWith('::')) {
    return false;
  }
  if (trimmed.endsWith(':') && !trimmed.endsWith('::')) {
    return false;
  }

  const parts = trimmed.split(':');
  let groupCount = 0;

  for (const part of parts) {
    if (part === '') {
      continue; // empty due to ::
    }
    // Each group must be 1 to 4 hex characters
    if (!/^[0-9a-f]{1,4}$/.test(part)) {
      return false;
    }
    groupCount++;
  }

  if (doubleColonCount === 1) {
    return groupCount < 8;
  }

  return groupCount === 8;
}
