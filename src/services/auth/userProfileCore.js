import {
  isAppwriteConflictError,
  isEmailUniqueConflict,
  preserveAppwriteError,
  runSingleFlight,
  sanitizeEmail,
} from "../../utils/appwriteIdempotency.js";
import { normalizePhoneInt } from "../../utils/phoneUtils.js";
import { normalizeAadharNumber } from "../../utils/profileCompletion.js";

function cleanOptionalText(val) {
  if (val === null || val === undefined) return null;
  const trimmed = String(val).trim();
  return trimmed ? trimmed : null;
}

/**
 * Normalizes a full or partial userProfile write payload so email is never ""
 * and phone / parentContact match Appwrite integer attributes cleanly.
 */
export function buildUserProfilePayload(data = {}, { includeDefaults = false } = {}) {
  const payload = {};

  if (includeDefaults) {
    payload.DOB = data.DOB || null;
    payload.address = data.address || null;
    const cleanEmail = sanitizeEmail(data.email);
    if (cleanEmail !== null) {
      payload.email = cleanEmail;
    }
    payload.gradeLevel = data.gradeLevel || null;
    payload.parentContact = normalizePhoneInt(data.parentContact);
    payload.phone = normalizePhoneInt(data.phone);
    payload.profileImage = data.profileImage || null;
    payload.role = data.role || null;
    payload.experience = data.experience || null;
    payload.userId = data.userId ? String(data.userId) : null;
    payload.userName = data.userName || null;
    payload.specialization = data.specialization || [];
    payload.motherName = cleanOptionalText(data.motherName);
    payload.religion = cleanOptionalText(data.religion);
    payload.category = cleanOptionalText(data.category);
    payload.qualification = cleanOptionalText(data.qualification);
    payload.aadharNo = cleanOptionalText(normalizeAadharNumber(data.aadharNo));
    payload.onboardingStep = data.onboardingStep ?? 0;
    payload.isProfileComplete = Boolean(data.isProfileComplete ?? false);
    return payload;
  }

  if ("DOB" in data) payload.DOB = data.DOB || null;
  if ("address" in data) payload.address = data.address || null;
  if ("email" in data) {
    const cleanEmail = sanitizeEmail(data.email);
    payload.email = cleanEmail;
  }
  if ("gradeLevel" in data) payload.gradeLevel = data.gradeLevel || null;
  if ("parentContact" in data) payload.parentContact = normalizePhoneInt(data.parentContact);
  if ("phone" in data) payload.phone = normalizePhoneInt(data.phone);
  if ("profileImage" in data) payload.profileImage = data.profileImage || null;
  if ("experience" in data) payload.experience = data.experience || null;
  if ("userName" in data) payload.userName = data.userName || null;
  if ("role" in data) payload.role = data.role || null;
  if ("specialization" in data) payload.specialization = data.specialization || [];
  if ("motherName" in data) payload.motherName = cleanOptionalText(data.motherName);
  if ("religion" in data) payload.religion = cleanOptionalText(data.religion);
  if ("category" in data) payload.category = cleanOptionalText(data.category);
  if ("qualification" in data) payload.qualification = cleanOptionalText(data.qualification);
  if ("aadharNo" in data) {
    payload.aadharNo = cleanOptionalText(normalizeAadharNumber(data.aadharNo));
  }
  if ("onboardingStep" in data && data.onboardingStep !== undefined) {
    payload.onboardingStep = data.onboardingStep;
  }
  if ("isProfileComplete" in data && data.isProfileComplete !== undefined) {
    payload.isProfileComplete = data.isProfileComplete;
  }

  return payload;
}

/**
 * Factory creating race-safe, idempotent userProfile CRUD operations.
 * Isolated from appwriteClient/import.meta so both app code and unit tests share one implementation.
 */
export function createUserProfileOps({
  database,
  Query,
  getDatabaseId,
  getCollectionId,
  checkProfileCompletion = null,
  logger = console,
}) {
  const profileCache = new Map();
  const profileRequests = new Map();
  const inFlightCreations = new Map();

  async function findProfileByUserId(userId) {
    const uid = String(userId || "").trim();
    if (!uid) return null;

    const databaseId = getDatabaseId();
    const tableId = getCollectionId();

    const listRes = await database.listRows({
      databaseId,
      tableId,
      queries: [Query.equal("userId", [uid]), Query.limit(2)],
    });

    const rows = listRes?.rows || listRes?.documents || [];
    const total = listRes?.total ?? rows.length;
    if (rows.length > 1 || total > 1) {
      logger.warn(
        `[userProfile] Multiple userProfile rows (${total}) detected for userId=${uid}. Using ${rows[0]?.$id}.`
      );
    }

    if (rows.length > 0) {
      return rows[0];
    }

    // Fallback: direct deterministic row lookup when rowId === userId
    if (typeof database.getRow === "function") {
      try {
        const direct = await database.getRow({
          databaseId,
          tableId,
          rowId: uid,
        });
        if (direct && (!direct.userId || direct.userId === uid)) {
          return direct;
        }
      } catch {
        // Not found by deterministic ID
      }
    }

    return null;
  }

  async function updateUserProfile(profileId, data) {
    const uid = data?.userId ? String(data.userId).trim() : null;
    const updatedData = buildUserProfilePayload(data, { includeDefaults: false });

    try {
      const response = await database.updateRow({
        databaseId: getDatabaseId(),
        tableId: getCollectionId(),
        rowId: profileId,
        data: updatedData,
      });

      if (response?.userId) {
        profileCache.set(response.userId, response);
      } else if (uid) {
        profileCache.delete(uid);
      }

      return response;
    } catch (error) {
      if (isAppwriteConflictError(error) && isEmailUniqueConflict(error)) {
        const err = new Error("An account profile with this email already exists.");
        err.code = 409;
        err.type = error?.type || "email_unique_conflict";
        err.cause = error;
        throw err;
      }
      logger.error("Appwrite error: updateUserProfile:", error);
      throw preserveAppwriteError(error, "Failed to update user profile");
    }
  }

  async function patchUserProfile(profileId, fields) {
    if (!profileId || !fields || typeof fields !== "object") {
      throw new Error("patchUserProfile: profileId and fields are required.");
    }

    const sanitizedFields = { ...fields };
    if ("email" in sanitizedFields) {
      sanitizedFields.email = sanitizeEmail(sanitizedFields.email);
    }
    if ("phone" in sanitizedFields) {
      sanitizedFields.phone = normalizePhoneInt(sanitizedFields.phone);
    }
    if ("parentContact" in sanitizedFields) {
      sanitizedFields.parentContact = normalizePhoneInt(sanitizedFields.parentContact);
    }

    try {
      const response = await database.updateRow({
        databaseId: getDatabaseId(),
        tableId: getCollectionId(),
        rowId: profileId,
        data: sanitizedFields,
      });

      if (response?.userId) {
        profileCache.set(response.userId, response);
      }

      return response;
    } catch (error) {
      if (isAppwriteConflictError(error) && isEmailUniqueConflict(error)) {
        const err = new Error("An account profile with this email already exists.");
        err.code = 409;
        err.type = error?.type || "email_unique_conflict";
        err.cause = error;
        throw err;
      }
      logger.error("Appwrite error: patchUserProfile:", error);
      throw preserveAppwriteError(error, "Failed to patch user profile");
    }
  }

  /**
   * Race-safe get-or-create (and optionally update) for userProfile.
   * Deduplicates concurrent creates for the same userId, creates with deterministic rowId = userId,
   * never queries by phone, and resolves 409 races vs email_unique conflicts cleanly.
   */
  async function getOrCreateUserProfile(data = {}, { updateIfExists = false } = {}) {
    const uid = String(data.userId || "").trim();
    if (!uid) {
      throw new Error("userId is required to create or resolve a userProfile.");
    }

    return runSingleFlight(inFlightCreations, uid, async () => {
      // Clear stale `false` miss cache entry before resolving/creating
      if (profileCache.get(uid) === false) {
        profileCache.delete(uid);
      }

      const existing = await findProfileByUserId(uid);
      if (existing) {
        if (updateIfExists) {
          return await updateUserProfile(existing.$id, data);
        }
        profileCache.set(uid, existing);
        return existing;
      }

      const userProfile = buildUserProfilePayload({ ...data, userId: uid }, { includeDefaults: true });

      try {
        const created = await database.createRow({
          databaseId: getDatabaseId(),
          tableId: getCollectionId(),
          rowId: uid,
          data: userProfile,
        });

        profileCache.set(uid, created);
        return created;
      } catch (error) {
        if (!isAppwriteConflictError(error)) {
          throw preserveAppwriteError(error, "Failed to create user profile");
        }

        // Distinguish userId_unique race (same user already created) vs email_unique (owned by someone else)
        const racedProfile = await findProfileByUserId(uid);
        if (racedProfile) {
          if (updateIfExists) {
            return await updateUserProfile(racedProfile.$id, data);
          }
          profileCache.set(uid, racedProfile);
          return racedProfile;
        }

        const conflictErr = new Error(
          isEmailUniqueConflict(error)
            ? "An account profile with this email already exists."
            : "A profile conflict occurred while saving your account. Please check your email and try again."
        );
        conflictErr.code = 409;
        conflictErr.type = error?.type || "email_unique_conflict";
        conflictErr.cause = error;
        throw conflictErr;
      }
    });
  }

  async function saveUserProfile(userId, data = {}) {
    return getOrCreateUserProfile({ ...data, userId }, { updateIfExists: true });
  }

  async function createUserProfile(data = {}) {
    return getOrCreateUserProfile(data, { updateIfExists: true });
  }

  async function createStubProfile(userId, name, email) {
    try {
      return await getOrCreateUserProfile(
        {
          userId,
          userName: name || "Unknown User",
          email: email || null,
          role: "Student",
          isProfileComplete: false,
          onboardingStep: 0,
        },
        { updateIfExists: false }
      );
    } catch (error) {
      logger.warn("createStubProfile warning:", error?.message);
      return null;
    }
  }

  async function getUserProfile(userId) {
    if (!userId) {
      return false;
    }

    const uid = String(userId).trim();
    if (!uid) return false;

    if (profileCache.has(uid)) {
      return profileCache.get(uid);
    }

    return runSingleFlight(profileRequests, uid, async () => {
      try {
        const profile = await findProfileByUserId(uid);
        if (!profile) {
          profileCache.set(uid, false);
          return false;
        }

        if (
          (profile.isProfileComplete === undefined || profile.isProfileComplete === null) &&
          typeof checkProfileCompletion === "function"
        ) {
          const { isComplete } = checkProfileCompletion(profile);
          profile.isProfileComplete = isComplete;
          if (isComplete && profile.$id) {
            database
              .updateRow({
                databaseId: getDatabaseId(),
                tableId: getCollectionId(),
                rowId: profile.$id,
                data: { isProfileComplete: true },
              })
              .catch((e) => logger.warn("[auto-patch] Failed to patch isProfileComplete:", e));
          }
        }

        profileCache.set(uid, profile);
        return profile;
      } catch (error) {
        logger.error("[DEBUG] Caught an error in getUserProfile:", error);
        if (error?.code === 402 || error?.type === "limit_databases_reads_exceeded") {
          throw error;
        }
        return false;
      }
    });
  }

  return {
    profileCache,
    profileRequests,
    inFlightCreations,
    findProfileByUserId,
    getOrCreateUserProfile,
    saveUserProfile,
    createUserProfile,
    createStubProfile,
    updateUserProfile,
    patchUserProfile,
    getUserProfile,
    clearCache() {
      profileCache.clear();
      profileRequests.clear();
      inFlightCreations.clear();
    },
  };
}
