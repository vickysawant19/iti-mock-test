/**
 * Shared Appwrite conflict detection, deterministic ID generation, and
 * single-flight deduplication utilities for race-safe database operations.
 */

/**
 * Detects HTTP 409 / unique index violation errors across Appwrite SDK errors.
 *
 * @param {any} error
 * @returns {boolean}
 */
export function isAppwriteConflictError(error) {
  if (!error) return false;
  if (Number(error.code) === 409) return true;
  const type = String(error.type || "").toLowerCase();
  if (
    type === "document_already_exists" ||
    type === "row_already_exists" ||
    type === "user_already_exists"
  ) {
    return true;
  }
  const msg = String(error.message || "").toLowerCase();
  return (
    msg.includes("already exists") ||
    msg.includes("duplicate") ||
    msg.includes("unique index") ||
    msg.includes("unique constraint")
  );
}

/**
 * Checks whether a conflict error explicitly references email uniqueness.
 *
 * @param {any} error
 * @returns {boolean}
 */
export function isEmailUniqueConflict(error) {
  const msg = String(error?.message || "").toLowerCase();
  return msg.includes("email_unique") || msg.includes("email already") || msg.includes("'email'") || msg.includes("attribute \"email\"");
}

/**
 * Normalizes optional email values so empty strings are never stored (prevents `email_unique` "" collisions).
 *
 * @param {any} email
 * @returns {string|null}
 */
export function sanitizeEmail(email) {
  if (typeof email !== "string") return email ?? null;
  const trimmed = email.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Builds an Error that preserves Appwrite `code`, `type`, and `response` metadata.
 *
 * @param {any} error
 * @param {string} [prefixMessage]
 * @returns {Error}
 */
export function preserveAppwriteError(error, prefixMessage = "") {
  if (error instanceof Error && (error.code !== undefined || error.type !== undefined)) {
    if (prefixMessage && !error.message.startsWith(prefixMessage)) {
      error.message = `${prefixMessage}: ${error.message}`;
    }
    return error;
  }
  const msg = prefixMessage
    ? `${prefixMessage}: ${error?.message || String(error)}`
    : error?.message || String(error);
  const wrapped = new Error(msg);
  if (error?.code !== undefined) wrapped.code = error.code;
  if (error?.type !== undefined) wrapped.type = error.type;
  if (error?.response !== undefined) wrapped.response = error.response;
  wrapped.cause = error;
  return wrapped;
}

function fnv1aHex(input, seed = 0x811c9dc5) {
  let hash = seed >>> 0;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

/**
 * Produces a deterministic <= 36-character Appwrite `$id` using pure JS hashing.
 * Safe in both browser (React/Vite) and Node.js runtimes.
 *
 * @param {string} prefix - Short prefix (e.g. "gs", "dm", "ms")
 * @param {...(string|number|null|undefined)} parts
 * @returns {string}
 */
export function makeDeterministicRowId(prefix, ...parts) {
  const canonical = parts.map((p) => String(p ?? "")).join("|");
  const h1 = fnv1aHex(canonical, 0x811c9dc5);
  const h2 = fnv1aHex(`s2:${canonical}`, 0x9e3779b1);
  const h3 = fnv1aHex([...canonical].reverse().join(""), 0x85ebca6b);
  const digest = `${h1}${h2}${h3}`; // 24 hex chars (96 bits)

  const cleanPrefix = String(prefix || "")
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 10);

  if (!cleanPrefix) {
    return digest;
  }
  return `${cleanPrefix}_${digest}`.slice(0, 36);
}

/**
 * Deduplicates concurrent in-flight async calls sharing the same key.
 *
 * @template T
 * @param {Map<string, Promise<T>>} inFlightMap
 * @param {string} key
 * @param {() => Promise<T>} task
 * @returns {Promise<T>}
 */
export function runSingleFlight(inFlightMap, key, task) {
  const existingPromise = inFlightMap.get(key);
  if (existingPromise) {
    return existingPromise;
  }

  const promise = Promise.resolve()
    .then(task)
    .finally(() => {
      if (inFlightMap.get(key) === promise) {
        inFlightMap.delete(key);
      }
    });

  inFlightMap.set(key, promise);
  return promise;
}
