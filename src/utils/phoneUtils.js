/**
 * Canonical phone normalization & validation helpers for 10-digit Indian mobile numbers.
 * Keeps `phone` and `parentContact` consistent with Appwrite `integer` schema columns.
 */

const VALID_INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;

/**
 * Strips non-digits, removes leading "91" (12 digits) or "0" (11 digits),
 * and returns a 10-digit integer if valid, or `null` otherwise.
 *
 * @param {string|number|null|undefined} raw
 * @returns {number|null}
 */
export function normalizePhoneInt(raw) {
  if (raw === null || raw === undefined || raw === "") {
    return null;
  }

  let digits = String(raw).replace(/\D/g, "");
  if (!digits) {
    return null;
  }

  if (digits.length === 12 && digits.startsWith("91")) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }

  if (!VALID_INDIAN_MOBILE_REGEX.test(digits)) {
    return null;
  }

  return Number(digits);
}

/**
 * Normalizes a phone value into a 10-digit string for controlled form inputs, or "".
 *
 * @param {string|number|null|undefined} raw
 * @returns {string}
 */
export function normalizePhoneString(raw) {
  const normalized = normalizePhoneInt(raw);
  return normalized === null ? "" : String(normalized);
}

/**
 * Returns true if the phone value normalizes to a valid 10-digit Indian mobile number.
 *
 * @param {string|number|null|undefined} raw
 * @returns {boolean}
 */
export function isValidPhone(raw) {
  return normalizePhoneInt(raw) !== null;
}

/**
 * Shared validator compatible with react-hook-form `validate` option.
 *
 * @param {string|number|null|undefined} raw
 * @param {{ required?: boolean, label?: string }} [options]
 * @returns {true|string}
 */
export function validatePhoneField(raw, { required = true, label = "Phone number" } = {}) {
  const hasValue = raw !== null && raw !== undefined && String(raw).trim() !== "";
  if (!hasValue) {
    return required ? `${label} is required` : true;
  }
  return isValidPhone(raw)
    ? true
    : `Please enter a valid 10-digit mobile number`;
}
