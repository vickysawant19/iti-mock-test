/**
 * Pure helpers for syllabus modules (`newModulesData`), module-question queries
 * (`questionData.moduleDocId` + `moduleId`), and `batch_game_settings` syncing.
 * Kept environment-free so both browser bundles and Node unit tests can import it.
 */

export function isModuleActive(mod) {
  return Boolean(mod) && mod.isActive !== false;
}

export function filterActiveModules(modules = []) {
  if (!Array.isArray(modules)) return [];
  return modules.filter(isModuleActive);
}

export function getNormalizedSortOrder(mod) {
  if (mod === null || mod === undefined) return Number.MAX_SAFE_INTEGER;
  const raw = mod.sortOrder;
  if (raw === null || raw === undefined || raw === "") {
    return Number.MAX_SAFE_INTEGER;
  }
  const num = Number(raw);
  return Number.isFinite(num) ? num : Number.MAX_SAFE_INTEGER;
}

/**
 * Sort syllabus modules by official `sortOrder` ascending, falling back to
 * `Number.MAX_SAFE_INTEGER` and natural numeric `moduleId` comparison.
 */
export function sortModulesBySyllabusOrder(modules = []) {
  if (!Array.isArray(modules)) return [];
  return [...modules].sort((a, b) => {
    const orderA = getNormalizedSortOrder(a);
    const orderB = getNormalizedSortOrder(b);
    if (orderA !== orderB) {
      return orderA - orderB;
    }

    const idCompare = String(a?.moduleId || "").localeCompare(
      String(b?.moduleId || ""),
      undefined,
      { numeric: true, sensitivity: "base" },
    );
    if (idCompare !== 0) return idCompare;

    return String(a?.moduleName || "").localeCompare(
      String(b?.moduleName || ""),
      undefined,
      { sensitivity: "base" },
    );
  });
}

/**
 * Format compact metadata chips for a module (LO number, NOS code, version).
 */
export function getModuleMetaTags(mod) {
  if (!mod) return [];
  const tags = [];
  if (mod.loNumber) tags.push(String(mod.loNumber).trim());
  if (mod.nosCode) tags.push(String(mod.nosCode).trim());
  if (mod.syllabusVersion) tags.push(String(mod.syllabusVersion).trim());
  return tags.filter(Boolean);
}

/**
 * Build an Appwrite Query matching questions linked to a module by either
 * immutable `moduleDocId` ($id) or legacy logical `moduleId`.
 */
export function buildModuleQuestionFilterQuery(moduleRef, QueryLib) {
  if (!moduleRef || !QueryLib) return null;

  if (typeof moduleRef === "string") {
    const trimmed = moduleRef.trim();
    if (!trimmed) return null;
    if (typeof QueryLib.or === "function") {
      return QueryLib.or([
        QueryLib.equal("moduleDocId", trimmed),
        QueryLib.equal("moduleId", trimmed),
      ]);
    }
    return QueryLib.equal("moduleId", trimmed);
  }

  const docId = String(moduleRef.$id || "").trim();
  const logicalId = String(moduleRef.moduleId || "").trim();

  if (docId && logicalId && typeof QueryLib.or === "function") {
    return QueryLib.or([
      QueryLib.equal("moduleDocId", docId),
      QueryLib.equal("moduleId", logicalId),
    ]);
  }
  if (docId) return QueryLib.equal("moduleDocId", docId);
  if (logicalId) return QueryLib.equal("moduleId", logicalId);
  return null;
}

/**
 * Build an Appwrite Query matching questions across multiple modules by either
 * `moduleDocId` or `moduleId`.
 */
export function buildModulesQuestionFilterQuery(moduleRefs = [], QueryLib) {
  if (!Array.isArray(moduleRefs) || moduleRefs.length === 0 || !QueryLib) {
    return null;
  }

  const docIds = [];
  const logicalIds = [];
  const seenDoc = new Set();
  const seenLogical = new Set();

  moduleRefs.forEach((item) => {
    if (!item) return;
    if (typeof item === "string") {
      const val = item.trim();
      if (val && !seenLogical.has(val)) {
        seenLogical.add(val);
        logicalIds.push(val);
      }
      if (val && !seenDoc.has(val)) {
        seenDoc.add(val);
        docIds.push(val);
      }
      return;
    }

    const docId = String(item.$id || "").trim();
    const logicalId = String(item.moduleId || "").trim();
    if (docId && !seenDoc.has(docId)) {
      seenDoc.add(docId);
      docIds.push(docId);
    }
    if (logicalId && !seenLogical.has(logicalId)) {
      seenLogical.add(logicalId);
      logicalIds.push(logicalId);
    }
  });

  if (docIds.length > 0 && logicalIds.length > 0 && typeof QueryLib.or === "function") {
    return QueryLib.or([
      QueryLib.equal("moduleDocId", docIds.length === 1 ? docIds[0] : docIds),
      QueryLib.equal(
        "moduleId",
        logicalIds.length === 1 ? logicalIds[0] : logicalIds,
      ),
    ]);
  }

  if (docIds.length > 0) {
    return QueryLib.equal("moduleDocId", docIds.length === 1 ? docIds[0] : docIds);
  }
  if (logicalIds.length > 0) {
    return QueryLib.equal(
      "moduleId",
      logicalIds.length === 1 ? logicalIds[0] : logicalIds,
    );
  }

  return null;
}

/**
 * Parse `batch_game_settings.selectedModuleId` ("M1,M2|tag1,tag2" or legacy "M1").
 */
export function parseBatchGameModuleConfig(selectedModuleId = "") {
  const raw = String(selectedModuleId || "").trim();
  if (!raw) return { moduleIds: [], tags: [] };

  if (raw.includes("|")) {
    const [modPart = "", tagPart = ""] = raw.split("|");
    return {
      moduleIds: modPart
        .split(",")
        .map((m) => m.trim())
        .filter(Boolean),
      tags: tagPart
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
    };
  }

  return {
    moduleIds: raw
      .split(",")
      .map((m) => m.trim())
      .filter(Boolean),
    tags: [],
  };
}

/**
 * Rewrite `batch_game_settings.selectedModuleId` and `selectedModuleName` when a
 * module's `moduleId` is intentionally renamed.
 */
export function replaceModuleIdInGameConfig(
  selectedModuleId = "",
  selectedModuleName = "",
  oldModuleId,
  newModuleId,
  moduleName = "",
) {
  const oldId = String(oldModuleId || "").trim();
  const nextId = String(newModuleId || "").trim();
  if (!oldId || !nextId || oldId === nextId) {
    return {
      changed: false,
      selectedModuleId,
      selectedModuleName,
    };
  }

  const { moduleIds, tags } = parseBatchGameModuleConfig(selectedModuleId);
  const hasMatch = moduleIds.some((id) => id === oldId);
  if (!hasMatch) {
    return {
      changed: false,
      selectedModuleId,
      selectedModuleName,
    };
  }

  const updatedModuleIds = [];
  const seen = new Set();
  moduleIds.forEach((id) => {
    const replaced = id === oldId ? nextId : id;
    if (replaced && !seen.has(replaced)) {
      seen.add(replaced);
      updatedModuleIds.push(replaced);
    }
  });

  const nextSelectedModuleId =
    tags.length > 0 || String(selectedModuleId || "").includes("|")
      ? `${updatedModuleIds.join(",")}|${tags.join(",")}`
      : updatedModuleIds.join(",");

  let nextSelectedModuleName = selectedModuleName || "";
  if (nextSelectedModuleName) {
    const separator = nextSelectedModuleName.includes(" | ") ? " | " : " ; ";
    const parts = nextSelectedModuleName.split(separator).map((part) => {
      const prefixPattern = new RegExp(`^${escapeRegExp(oldId)}\\s*[—:-]`, "i");
      if (prefixPattern.test(part.trim())) {
        return moduleName ? `${nextId} — ${moduleName}` : part.trim().replace(prefixPattern, `${nextId} —`);
      }
      return part;
    });
    nextSelectedModuleName = parts.join(separator);
  }

  return {
    changed: true,
    selectedModuleId: nextSelectedModuleId,
    selectedModuleName: nextSelectedModuleName,
  };
}

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
