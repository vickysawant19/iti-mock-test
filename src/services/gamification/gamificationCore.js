import {
  isAppwriteConflictError,
  makeDeterministicRowId,
  runSingleFlight,
} from "../../utils/appwriteIdempotency.js";

const inFlightStatsInit = new Map();
const inFlightMissionsInit = new Map();
const inFlightSettingsUpsert = new Map();
const inFlightAchievementUnlock = new Map();
const inFlightChallengeProgress = new Map();

export function clearGamificationFlightCaches() {
  inFlightStatsInit.clear();
  inFlightMissionsInit.clear();
  inFlightSettingsUpsert.clear();
  inFlightAchievementUnlock.clear();
  inFlightChallengeProgress.clear();
}

/**
 * Deduplicated, 409-safe find-or-create for `student_game_stats` (`unique_student_batch(studentId, batchId)`).
 */
export async function getOrInitGameStats({
  studentId,
  batchId,
  findExisting,
  createRow,
  buildNewStats,
}) {
  const flightKey = `${studentId}:${batchId}`;
  return runSingleFlight(inFlightStatsInit, flightKey, async () => {
    const existing = await findExisting(studentId, batchId);
    if (existing) {
      return existing;
    }

    const rowId = makeDeterministicRowId("gs", studentId, batchId);
    const data = buildNewStats();

    try {
      return await createRow(rowId, data);
    } catch (error) {
      if (!isAppwriteConflictError(error)) {
        throw error;
      }
      const raced = await findExisting(studentId, batchId);
      if (raced) {
        return raced;
      }
      throw error;
    }
  });
}

/**
 * Deduplicated, 409-safe upsert for `batch_game_settings` (`unique_batch_settings(batchId)`).
 */
export async function upsertBatchGameSettingsIdempotent({
  batchId,
  payload,
  findExistingId,
  updateRow,
  createRow,
}) {
  return runSingleFlight(inFlightSettingsUpsert, String(batchId), async () => {
    const existingId = await findExistingId(batchId);
    if (existingId) {
      return await updateRow(existingId, payload);
    }

    const rowId = makeDeterministicRowId("bgs", batchId);
    try {
      return await createRow(rowId, payload);
    } catch (error) {
      if (!isAppwriteConflictError(error)) {
        throw error;
      }
      const racedId = await findExistingId(batchId);
      if (racedId) {
        return await updateRow(racedId, payload);
      }
      throw error;
    }
  });
}

/**
 * Deduplicated, sequential, 409-safe initialization for `daily_missions`
 * (`unique_student_mission_date(studentId, missionId, date)`).
 */
export async function getOrInitDailyMissions({
  studentId,
  batchId,
  date,
  findExistingForDay,
  findExistingMission,
  createMissionRow,
  templates,
}) {
  const flightKey = `${studentId}:${date}`;
  return runSingleFlight(inFlightMissionsInit, flightKey, async () => {
    const existing = await findExistingForDay(studentId, date);
    if (existing && existing.length > 0) {
      return existing;
    }

    const created = [];
    for (const tpl of templates) {
      const rowId = makeDeterministicRowId("dm", studentId, tpl.missionId, date);
      const missionPayload = {
        studentId,
        batchId,
        date,
        missionId: tpl.missionId,
        type: tpl.type,
        label: tpl.label,
        progress: 0,
        target: tpl.target,
        rewardXp: tpl.rewardXp,
        rewardCoins: tpl.rewardCoins,
        claimed: false,
      };

      try {
        const doc = await createMissionRow(rowId, missionPayload);
        if (doc) created.push(doc);
      } catch (error) {
        if (!isAppwriteConflictError(error)) {
          throw error;
        }
        const raced = await findExistingMission(studentId, tpl.missionId, date);
        if (raced) {
          created.push(raced);
        }
      }
    }

    return created;
  });
}

/**
 * Idempotent unlock for `student_achievements` (`unique_student_ach(studentId, achievementId, batchId)`).
 */
export async function unlockAchievementIdempotent({
  studentId,
  achievementId,
  batchId,
  unlockedAt = new Date().toISOString(),
  findExisting,
  createRow,
}) {
  const flightKey = `${studentId}:${achievementId}:${batchId}`;
  return runSingleFlight(inFlightAchievementUnlock, flightKey, async () => {
    const existing = await findExisting(studentId, achievementId, batchId);
    if (existing) {
      return existing;
    }

    const rowId = makeDeterministicRowId("ach", studentId, achievementId, batchId);
    try {
      return await createRow(rowId, {
        studentId,
        achievementId,
        unlockedAt,
        batchId,
      });
    } catch (error) {
      if (!isAppwriteConflictError(error)) {
        throw error;
      }
      const raced = await findExisting(studentId, achievementId, batchId);
      if (raced) {
        return raced;
      }
      throw error;
    }
  });
}

/**
 * Deduplicated, 409-safe find-or-create for `batch_challenge_progress`
 * (`unique_student_challenge(studentId, challengeId)`).
 */
export async function getOrInitChallengeProgress({
  studentId,
  challengeId,
  buildDefaults,
  findExisting,
  createRow,
}) {
  const flightKey = `${studentId}:${challengeId}`;
  return runSingleFlight(inFlightChallengeProgress, flightKey, async () => {
    const existing = await findExisting(studentId, challengeId);
    if (existing) {
      return existing;
    }

    const rowId = makeDeterministicRowId("cp", studentId, challengeId);
    try {
      return await createRow(rowId, buildDefaults());
    } catch (error) {
      if (!isAppwriteConflictError(error)) {
        throw error;
      }
      const raced = await findExisting(studentId, challengeId);
      if (raced) {
        return raced;
      }
      throw error;
    }
  });
}
