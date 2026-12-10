import crypto from 'crypto';
import { Query } from 'node-appwrite';

/**
 * Checks whether an Appwrite SDK error represents a unique constraint / 409 conflict.
 */
export function isUniqueConflictError(error) {
  if (!error) return false;
  if (Number(error.code) === 409) return true;
  const type = String(error.type || '').toLowerCase();
  if (
    type === 'document_already_exists' ||
    type === 'row_already_exists' ||
    type === 'user_already_exists'
  ) {
    return true;
  }
  const msg = String(error.message || '').toLowerCase();
  return (
    msg.includes('already exists') ||
    msg.includes('duplicate') ||
    msg.includes('unique index') ||
    msg.includes('unique constraint')
  );
}

/**
 * Canonical 10-digit Indian mobile number normalizer for Appwrite integer phone fields.
 * Strips non-digits, removes leading "91" (12 digits) or "0" (11 digits), requires /^[6-9]\d{9}$/.
 */
export function normalizePhoneInt(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  let digits = String(raw).replace(/\D/g, '');
  if (!digits) return null;

  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }

  if (!/^[6-9]\d{9}$/.test(digits)) {
    return null;
  }

  return Number(digits);
}

/**
 * Sanitizes email values before writing to userProfile so empty strings never collide on email_unique.
 */
export function sanitizeEmail(email) {
  if (typeof email !== 'string') return email ?? null;
  const trimmed = email.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Produces a deterministic <= 36-char Appwrite row ID from arbitrary tuple parts.
 */
export function makeDeterministicHashId(prefix, ...parts) {
  const hash = crypto
    .createHash('md5')
    .update(parts.map((p) => String(p ?? '')).join('|'))
    .digest('hex');

  if (!prefix) return hash;
  const cleanPrefix = String(prefix).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 10);
  return `${cleanPrefix}_${hash.slice(0, 35 - cleanPrefix.length)}`;
}

/**
 * Resolves a userProfile row by userId without assuming profile.$id === userId.
 */
export async function resolveUserProfileByUserId(
  tablesDB,
  databaseId,
  tableId,
  userId,
  log = () => {}
) {
  const uid = String(userId || '').trim();
  if (!uid) {
    return { profile: null, duplicateCount: 0 };
  }

  const profileList = await tablesDB.listRows({
    databaseId,
    tableId,
    queries: [Query.equal('userId', [uid]), Query.limit(2)],
  });

  const rows = profileList.rows || profileList.documents || [];
  if (rows.length > 1 || (profileList.total ?? rows.length) > 1) {
    log(
      `[userProfile] Duplicate profiles detected for userId=${uid} (found ${
        profileList.total ?? rows.length
      }). Using ${rows[0]?.$id}.`
    );
  }

  if (rows.length > 0) {
    return { profile: rows[0], duplicateCount: Math.max(0, rows.length - 1) };
  }

  // Fallback: direct deterministic getRow check
  try {
    const direct = await tablesDB.getRow({
      databaseId,
      tableId,
      rowId: uid,
    });
    if (direct && (!direct.userId || direct.userId === uid)) {
      return { profile: direct, duplicateCount: 0 };
    }
  } catch {
    // Not found by deterministic $id
  }

  return { profile: null, duplicateCount: 0 };
}

/**
 * Sanitizes incoming userProfile payload fields for unique constraints and integer schema.
 */
export function sanitizeUserProfilePayload(data = {}) {
  const sanitized = { ...data };

  if (Object.prototype.hasOwnProperty.call(sanitized, 'email')) {
    const cleanEmail = sanitizeEmail(sanitized.email);
    if (cleanEmail === null) {
      delete sanitized.email;
    } else {
      sanitized.email = cleanEmail;
    }
  }

  if (Object.prototype.hasOwnProperty.call(sanitized, 'phone')) {
    const normalizedPhone = normalizePhoneInt(sanitized.phone);
    sanitized.phone = normalizedPhone;
  }

  if (Object.prototype.hasOwnProperty.call(sanitized, 'parentContact')) {
    const normalizedParent = normalizePhoneInt(sanitized.parentContact);
    sanitized.parentContact = normalizedParent;
  }

  return sanitized;
}

/**
 * Idempotently resolves, creates (with rowId = userId), or updates a userProfile row.
 * Catches 409 conflicts and distinguishes userId_unique races from email_unique conflicts.
 */
export async function upsertUserProfileServer({
  tablesDB,
  databaseId,
  tableId,
  userId,
  data = {},
  permissions = undefined,
  log = () => {},
}) {
  const uid = String(userId || '').trim();
  if (!uid) {
    throw new Error('upsertUserProfileServer requires userId');
  }

  const cleanData = sanitizeUserProfilePayload({ ...data, userId: uid });
  const { profile } = await resolveUserProfileByUserId(tablesDB, databaseId, tableId, uid, log);

  if (profile) {
    return await tablesDB.updateRow({
      databaseId,
      tableId,
      rowId: profile.$id,
      data: cleanData,
      permissions,
    });
  }

  try {
    return await tablesDB.createRow({
      databaseId,
      tableId,
      rowId: uid,
      data: cleanData,
      permissions,
    });
  } catch (err) {
    if (!isUniqueConflictError(err)) {
      throw err;
    }

    const { profile: racedProfile } = await resolveUserProfileByUserId(
      tablesDB,
      databaseId,
      tableId,
      uid,
      log
    );

    if (racedProfile) {
      return await tablesDB.updateRow({
        databaseId,
        tableId,
        rowId: racedProfile.$id,
        data: cleanData,
        permissions,
      });
    }

    const conflictErr = new Error(
      'Unique constraint conflict while creating userProfile: email already belongs to another user.'
    );
    conflictErr.code = 409;
    conflictErr.type = err.type || 'document_already_exists';
    conflictErr.cause = err;
    throw conflictErr;
  }
}
