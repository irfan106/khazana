import { isValidVerhoeff } from './verhoeff';

/** Uppercase, strip spaces and hyphens — how ID numbers are compared and stored. */
export function normaliseIdNumber(value: string): string {
  return value.replace(/[\s-]/g, '').toUpperCase();
}

/** Aadhaar: 12 digits, never starts with 0 or 1, Verhoeff check digit. */
export function isValidAadhaar(value: string): boolean {
  const digits = normaliseIdNumber(value);
  return /^[2-9]\d{11}$/.test(digits) && isValidVerhoeff(digits);
}

/** "123412341234" → "1234 1234 1234". */
export function formatAadhaar(value: string): string {
  return normaliseIdNumber(value)
    .replace(/\D/g, '')
    .slice(0, 12)
    .replace(/(\d{4})(?=\d)/g, '$1 ');
}

/** PAN: AAAAA9999A; the 4th letter is the holder type (P = person, C = company…). */
export function isValidPan(value: string): boolean {
  return /^[A-Z]{3}[ABCFGHJLPT][A-Z]\d{4}[A-Z]$/.test(normaliseIdNumber(value));
}

/** Indian passport: one letter + 7 digits. */
export function isValidPassport(value: string): boolean {
  return /^[A-Z][1-9]\d{6}$/.test(normaliseIdNumber(value));
}

/** Voter ID (EPIC): three letters + seven digits. */
export function isValidVoterId(value: string): boolean {
  return /^[A-Z]{3}\d{7}$/.test(normaliseIdNumber(value));
}

/**
 * Driving licence: state code + RTO code + year + serial, e.g. MH14 20110012345.
 * Older state formats vary, so only the state/RTO prefix and overall length are enforced.
 */
export function isValidDrivingLicence(value: string): boolean {
  return /^[A-Z]{2}\d{2}[A-Z0-9]{9,12}$/.test(normaliseIdNumber(value));
}

/** Vehicle registration: MH12AB1234, DL3CAB1234 or Bharat series 22BH1234AA. */
export function isValidVehicleRegistration(value: string): boolean {
  const plate = normaliseIdNumber(value);
  return /^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{4}$/.test(plate) || /^\d{2}BH\d{4}[A-Z]{1,2}$/.test(plate);
}

/** Masked for list views: shows only the last 4 characters. */
export function maskIdNumber(value: string, visible = 4): string {
  const clean = normaliseIdNumber(value);
  if (clean.length <= visible) return clean;
  return `•••• ${clean.slice(-visible)}`;
}
