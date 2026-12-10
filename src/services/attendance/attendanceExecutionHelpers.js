const TIMEOUT_OR_NETWORK_PATTERN =
  /timed?\s*out|timeout|aborted|fetch failed|network|econnreset|socket|502|503|504|408/i;

/**
 * Unwrap an Appwrite Cloud Function execution response, ensuring container
 * timeouts, HTTP 4xx/5xx execution failures, and server errors are surfaced
 * accurately instead of throwing bare JSON.parse or generic fallback errors.
 */
export function unwrapFunctionExecution(
  response,
  fallbackMessage = "Cloud execution failed",
  logLabel = null,
) {
  let resData = {};
  const rawBody =
    typeof response?.responseBody === "string"
      ? response.responseBody.trim()
      : "";
  let parseError = null;

  if (rawBody) {
    try {
      resData = JSON.parse(rawBody) || {};
    } catch (err) {
      parseError = err;
    }
  }

  if (logLabel && Array.isArray(resData?.logs) && resData.logs.length > 0) {
    console.group(logLabel);
    resData.logs.forEach((entry) => console.log(entry));
    console.groupEnd();
  }

  const statusCode = Number(response?.responseStatusCode || 0);
  const executionStatus = response?.status || "";
  const executionErrors =
    typeof response?.errors === "string" ? response.errors.trim() : "";

  if (resData && resData.success === false) {
    const msg = resData.error || resData.message || executionErrors || fallbackMessage;
    const err = new Error(msg);
    err.statusCode = statusCode || 400;
    err.executionStatus = executionStatus;
    err.isExecutionTimeout = TIMEOUT_OR_NETWORK_PATTERN.test(msg);
    err.isRecoverable = err.isExecutionTimeout || err.statusCode >= 500;
    throw err;
  }

  if (
    executionStatus === "failed" ||
    statusCode >= 400 ||
    (executionErrors && !resData?.success)
  ) {
    const msg =
      resData?.error ||
      resData?.message ||
      executionErrors ||
      `Cloud execution ${executionStatus || "failed"} (HTTP ${statusCode || 500})`;
    const err = new Error(msg);
    err.statusCode = statusCode || 500;
    err.executionStatus = executionStatus || "failed";
    err.isExecutionTimeout =
      TIMEOUT_OR_NETWORK_PATTERN.test(msg) ||
      (err.statusCode >= 500 && !resData?.error);
    err.isRecoverable =
      err.isExecutionTimeout || err.statusCode >= 500 || err.statusCode === 408 || err.statusCode === 429;
    throw err;
  }

  if (parseError) {
    const err = new Error(
      `Cloud execution returned an invalid response (status: ${executionStatus || "unknown"})`,
    );
    err.statusCode = statusCode || 500;
    err.executionStatus = executionStatus;
    err.isRecoverable = true;
    throw err;
  }

  if (!resData || !resData.success) {
    const err = new Error(resData?.error || fallbackMessage);
    err.statusCode = statusCode || 500;
    err.executionStatus = executionStatus;
    err.isRecoverable = err.statusCode >= 500 || !rawBody;
    throw err;
  }

  return resData.data;
}

export function isRecoverableExecutionError(error) {
  if (!error) return false;
  if (error.isRecoverable === true || error.isExecutionTimeout === true) {
    return true;
  }
  const statusCode = Number(error.statusCode ?? error.code ?? 0);
  if (statusCode === 408 || statusCode === 429 || statusCode >= 500) {
    return true;
  }
  if (statusCode >= 400 && statusCode < 500) {
    return false;
  }
  return TIMEOUT_OR_NETWORK_PATTERN.test(String(error.message || ""));
}

export function normalizeAttendanceRecordInput(record) {
  const userId = String(record?.userId || "").trim();
  const dayType = record?.dayType || (record?.isHoliday ? "HOLIDAY" : "WORKING");
  const attendanceStatus =
    record?.attendanceStatus ||
    (record?.status ? String(record.status).toUpperCase() : "PRESENT");
  const status = record?.status || attendanceStatus.toLowerCase();
  const leaveType = record?.leaveType || null;
  const remarks = record?.remarks || null;

  return {
    ...record,
    userId,
    dayType,
    attendanceStatus,
    status,
    leaveType,
    remarks,
  };
}

export function dedupeAttendanceInput(attendanceData = []) {
  const deduped = new Map();
  (attendanceData || []).forEach((record) => {
    const uid = String(record?.userId || "").trim();
    if (uid) {
      deduped.set(uid, normalizeAttendanceRecordInput({ ...record, userId: uid }));
    }
  });
  return Array.from(deduped.values());
}

export function doesRowMatchExpected(existing, expectedRecord) {
  if (!existing || !expectedRecord) return false;
  const expected = normalizeAttendanceRecordInput(expectedRecord);
  return (
    existing.status === expected.status &&
    existing.attendanceStatus === expected.attendanceStatus &&
    existing.dayType === expected.dayType &&
    (existing.leaveType || null) === expected.leaveType &&
    (existing.remarks || null) === expected.remarks &&
    existing.verificationStatus !== "PENDING"
  );
}

export function findPendingAttendanceItems(attendanceData = [], existingDocs = []) {
  const existingByUser = new Map();
  (existingDocs || []).forEach((doc) => {
    if (doc?.userId && !existingByUser.has(doc.userId)) {
      existingByUser.set(doc.userId, doc);
    }
  });

  return dedupeAttendanceInput(attendanceData).filter((item) => {
    const existing = existingByUser.get(item.userId);
    return !doesRowMatchExpected(existing, item);
  });
}

function mergeDocsByIdOrUser(primaryDocs = [], secondaryDocs = []) {
  const byKey = new Map();
  [...primaryDocs, ...secondaryDocs].forEach((doc) => {
    if (!doc) return;
    const key = doc.$id || `${doc.userId}:${doc.date}`;
    byKey.set(key, doc);
  });
  return Array.from(byKey.values());
}

/**
 * Execute markBatchAttendance with automatic DB reconciliation & chunked fallback
 * when an execution times out or hits a transient gateway/socket error.
 */
export async function runMarkBatchWithReconciliation({
  batchId,
  formattedDate,
  attendanceData,
  invokeMarkBatch,
  invokeCreateAttendance,
  getBatchAttendanceByDate,
  recalculateMonthlyStats,
  chunkSize = 10,
}) {
  const dedupedInput = dedupeAttendanceInput(attendanceData);

  try {
    return await invokeMarkBatch(dedupedInput);
  } catch (primaryError) {
    if (!isRecoverableExecutionError(primaryError)) {
      throw primaryError;
    }

    // Check what the server already wrote before timing out or dropping the response.
    let existingRes;
    try {
      existingRes = await getBatchAttendanceByDate(batchId, formattedDate);
    } catch {
      existingRes = null;
    }

    const existingDocs = existingRes?.documents || [];
    const expectedUserSet = new Set(dedupedInput.map((item) => item.userId));
    const matchingExisting = existingDocs.filter(
      (doc) => expectedUserSet.has(doc?.userId) && !doc?.deletedAt,
    );
    const pendingItems = findPendingAttendanceItems(dedupedInput, existingDocs);
    const yearMonth = String(formattedDate || "").slice(0, 7);

    // Every record is already committed identically in the DB -> ensure monthly stats match and return cleanly.
    if (existingRes && pendingItems.length === 0) {
      if (typeof recalculateMonthlyStats === "function" && yearMonth.length === 7) {
        try {
          await recalculateMonthlyStats(batchId, yearMonth);
        } catch (statsErr) {
          console.warn("[markBatchAttendance] Stats reconciliation warning:", statsErr?.message);
        }
      }
      return {
        success: matchingExisting,
        errors: [],
        total: matchingExisting.length,
        created: 0,
        updated: 0,
        failed: 0,
        reconciled: true,
      };
    }

    // Retry only unsaved/mismatched items in smaller chunks (falling back per-row if needed).
    const itemsToProcess = existingRes ? pendingItems : dedupedInput;
    const recoveredDocs = [...matchingExisting];
    const rowFailures = [];
    let needsStatsSync = false;

    for (let i = 0; i < itemsToProcess.length; i += chunkSize) {
      const chunk = itemsToProcess.slice(i, i + chunkSize);
      try {
        const chunkData = await invokeMarkBatch(chunk);
        if (Array.isArray(chunkData?.success)) {
          recoveredDocs.push(...chunkData.success);
        }
        if (Array.isArray(chunkData?.errors) && chunkData.errors.length > 0) {
          rowFailures.push(...chunkData.errors);
        }
      } catch (chunkErr) {
        if (!isRecoverableExecutionError(chunkErr) || typeof invokeCreateAttendance !== "function") {
          rowFailures.push({ error: chunkErr.message, userIds: chunk.map((c) => c.userId) });
          continue;
        }
        needsStatsSync = true;
        for (const item of chunk) {
          try {
            const saved = await invokeCreateAttendance(
              { ...item, batchId, date: formattedDate },
              true,
            );
            if (saved) recoveredDocs.push(saved);
          } catch (itemErr) {
            rowFailures.push({ userId: item.userId, error: itemErr.message });
          }
        }
      }
    }

    if (needsStatsSync && typeof recalculateMonthlyStats === "function" && yearMonth.length === 7) {
      try {
        await recalculateMonthlyStats(batchId, yearMonth);
      } catch (statsErr) {
        console.warn("[markBatchAttendance] Post-fallback stats sync warning:", statsErr?.message);
      }
    }

    // Confirm latest server rows so UI stays consistent even on partial failures.
    let finalDocs = recoveredDocs;
    try {
      const latestRes = await getBatchAttendanceByDate(batchId, formattedDate);
      if (Array.isArray(latestRes?.documents)) {
        finalDocs = mergeDocsByIdOrUser(
          recoveredDocs,
          latestRes.documents.filter((doc) => expectedUserSet.has(doc?.userId)),
        );
      }
    } catch {
      // Keep recoveredDocs
    }

    if (rowFailures.length > 0) {
      const err = new Error(
        `Saved ${finalDocs.length}/${dedupedInput.length} records; ${rowFailures.length} failed (${rowFailures[0]?.error || primaryError.message})`,
      );
      err.reconciledDocs = finalDocs;
      err.partialFailures = rowFailures;
      throw err;
    }

    const mergedSuccess = mergeDocsByIdOrUser(finalDocs, []);
    return {
      success: mergedSuccess,
      errors: [],
      total: mergedSuccess.length,
      created: 0,
      updated: 0,
      failed: 0,
      reconciled: true,
    };
  }
}
