import { Query } from "appwrite";
import conf from "../../config/config";
import { appwriteClientService as appwriteService } from "../core/appwriteClient";
import {
  isAppwriteConflictError,
  makeDeterministicRowId,
} from "../../utils/appwriteIdempotency";
import {
  buildModuleQuestionFilterQuery,
  filterActiveModules,
  replaceModuleIdInGameConfig,
  sortModulesBySyllabusOrder,
} from "../../utils/moduleHelpers";

function safeParseArrayField(arr = []) {
  if (!Array.isArray(arr)) return [];
  return arr.map((item) => {
    if (typeof item !== "string") return item;
    try {
      return JSON.parse(item);
    } catch {
      return item;
    }
  });
}

function serializeArrayField(arr = []) {
  if (!Array.isArray(arr)) return [];
  return arr.map((item) =>
    typeof item === "string" ? item : JSON.stringify(item),
  );
}

function parseModuleRow(doc) {
  if (!doc) return doc;
  return {
    ...doc,
    evalutionsPoints: safeParseArrayField(doc.evalutionsPoints),
    images: safeParseArrayField(doc.images),
    topics: safeParseArrayField(doc.topics),
  };
}

function normalizeModuleWritePayload(cleanData, { isCreate = false } = {}) {
  const payload = { ...cleanData };

  if (payload.moduleId !== undefined && payload.moduleId !== null) {
    payload.moduleId = String(payload.moduleId).trim();
  }

  if (payload.sortOrder !== undefined && payload.sortOrder !== null && payload.sortOrder !== "") {
    const num = Math.floor(Number(payload.sortOrder));
    payload.sortOrder = Number.isFinite(num) && num >= 0 ? num : 0;
  } else if (isCreate) {
    payload.sortOrder = 0;
  } else {
    delete payload.sortOrder;
  }

  if (payload.isActive !== undefined && payload.isActive !== null) {
    payload.isActive = Boolean(payload.isActive);
  } else if (isCreate) {
    payload.isActive = true;
  }

  if (payload.syllabusVersion !== undefined) {
    const trimmed = payload.syllabusVersion === null ? "" : String(payload.syllabusVersion).trim();
    payload.syllabusVersion = trimmed || (isCreate ? "CTS 3.0" : undefined);
    if (payload.syllabusVersion === undefined) delete payload.syllabusVersion;
  } else if (isCreate) {
    payload.syllabusVersion = "CTS 3.0";
  }

  if (payload.loNumber !== undefined) {
    const trimmed = payload.loNumber === null ? "" : String(payload.loNumber).trim();
    payload.loNumber = trimmed || null;
  }

  if (payload.nosCode !== undefined) {
    const trimmed = payload.nosCode === null ? "" : String(payload.nosCode).trim();
    payload.nosCode = trimmed || null;
  }

  if (payload.moduleDuration !== undefined && payload.moduleDuration !== null && payload.moduleDuration !== "") {
    const dur = Math.floor(Number(payload.moduleDuration));
    if (Number.isFinite(dur)) payload.moduleDuration = dur;
  }

  if (payload.hours !== undefined && payload.hours !== null && payload.hours !== "") {
    const hrs = Math.floor(Number(payload.hours));
    payload.hours = Number.isFinite(hrs) && hrs >= 0 ? hrs : 0;
  }

  payload.evalutionsPoints = serializeArrayField(cleanData.evalutionsPoints);
  payload.images = serializeArrayField(cleanData.images);
  payload.topics = serializeArrayField(cleanData.topics);

  return payload;
}

export class ModuleServices {
  constructor() {
    this.client = appwriteService.getClient();
    this.database = appwriteService.getTablesDB();
  }

  async getModule(moduleDocId) {
    try {
      const row = await this.database.getRow({
        databaseId: conf.databaseId,
        tableId: conf.newModulesDataCollectionId,
        rowId: moduleDocId,
      });
      return parseModuleRow(row);
    } catch (error) {
      console.error("Error getting module", error);
      throw new Error(error?.message || String(error));
    }
  }

  async getModuleByLogicalId(tradeId, subjectId, year, moduleIdString) {
    try {
      const response = await this.database.listRows({
        databaseId: conf.databaseId,
        tableId: conf.newModulesDataCollectionId,
        queries: [
          Query.equal("tradeId", tradeId),
          Query.equal("subjectId", subjectId),
          Query.equal("year", year),
          Query.equal("moduleId", moduleIdString),
          Query.limit(1),
        ],
      });
      return (response.rows || response.documents)?.[0] || null;
    } catch (error) {
      console.error("Error getting module by logical ID", error);
      return null;
    }
  }

  async getNewModulesData(tradeId, subjectId, year, options = {}) {
    if (!tradeId || !subjectId || !year) {
      console.warn(
        "[ModuleServices] Skipping fetch: missing required parameters",
        { tradeId, subjectId, year },
      );
      return [];
    }
    const { includeInactive = false } = options;
    try {
      let allDocuments = [];
      let offset = 0;
      const limit = 100;

      while (true) {
        const response = await this.database.listRows({
          databaseId: conf.databaseId,
          tableId: conf.newModulesDataCollectionId,
          queries: [
            Query.equal("tradeId", tradeId),
            Query.equal("subjectId", subjectId),
            Query.equal("year", year),
            Query.orderAsc("sortOrder"),
            Query.limit(limit),
            Query.offset(offset),
          ],
        });

        const rows = response.rows || response.documents || [];
        allDocuments = allDocuments.concat(rows);

        if (rows.length < limit) {
          break;
        }
        offset += limit;
      }

      const parsed = allDocuments.map(parseModuleRow);
      const filtered = includeInactive ? parsed : filterActiveModules(parsed);
      return sortModulesBySyllabusOrder(filtered);
    } catch (error) {
      console.error("Error getting newModules", error);
      throw new Error(error?.message || String(error));
    }
  }

  async getModulesByTrade(tradeId, options = {}) {
    if (!tradeId) return [];
    const { includeInactive = false } = options;
    try {
      let allDocuments = [];
      let offset = 0;
      const limit = 100;

      while (true) {
        const response = await this.database.listRows({
          databaseId: conf.databaseId,
          tableId: conf.newModulesDataCollectionId,
          queries: [
            Query.equal("tradeId", tradeId),
            Query.orderAsc("sortOrder"),
            Query.limit(limit),
            Query.offset(offset),
          ],
        });

        const rows = response.rows || response.documents || [];
        allDocuments = allDocuments.concat(rows);

        if (rows.length < limit) {
          break;
        }
        offset += limit;
      }

      const parsed = allDocuments.map(parseModuleRow);
      const filtered = includeInactive ? parsed : filterActiveModules(parsed);
      return sortModulesBySyllabusOrder(filtered);
    } catch (error) {
      console.error("Error getting modules by trade", error);
      return [];
    }
  }

  async createNewModulesData(newModulesData) {
    try {
      const { subjectName, ...cleanData } = newModulesData;
      const rowId =
        cleanData.tradeId && cleanData.subjectId && cleanData.moduleId
          ? makeDeterministicRowId(
              "mod",
              cleanData.tradeId,
              cleanData.subjectId,
              cleanData.moduleId,
            )
          : "unique()";

      const formattedPayload = normalizeModuleWritePayload(cleanData, { isCreate: true });

      let response;
      try {
        response = await this.database.createRow({
          databaseId: conf.databaseId,
          tableId: conf.newModulesDataCollectionId,
          rowId,
          data: formattedPayload,
        });
      } catch (createErr) {
        if (
          !isAppwriteConflictError(createErr) ||
          !cleanData.tradeId ||
          !cleanData.subjectId ||
          !cleanData.moduleId
        ) {
          throw createErr;
        }
        const existing = await this.database.listRows({
          databaseId: conf.databaseId,
          tableId: conf.newModulesDataCollectionId,
          queries: [
            Query.equal("tradeId", cleanData.tradeId),
            Query.equal("subjectId", cleanData.subjectId),
            Query.equal("moduleId", cleanData.moduleId),
            Query.limit(1),
          ],
        });
        const existingRow = existing?.rows?.[0] || existing?.documents?.[0];
        if (!existingRow?.$id) {
          const dupErr = new Error("This module already exists for this trade and subject.");
          dupErr.code = 409;
          throw dupErr;
        }
        return await this.updateNewModulesData({
          ...newModulesData,
          $id: existingRow.$id,
        });
      }
      return parseModuleRow(response);
    } catch (error) {
      console.error("Appwrite error:  add new Data:", error);
      throw new Error(`Error: ${error.message.split(".")[0]}`);
    }
  }

  async updateNewModulesData(newModulesData) {
    try {
      const {
        subjectName,
        $id,
        $collectionId,
        $databaseId,
        $createdAt,
        $updatedAt,
        $permissions,
        $sequence,
        ...cleanData
      } = newModulesData;
      const formattedPayload = normalizeModuleWritePayload(cleanData, { isCreate: false });
      const response = await this.database.updateRow({
        databaseId: conf.databaseId,
        tableId: conf.newModulesDataCollectionId,
        rowId: $id,
        data: formattedPayload,
      });

      return parseModuleRow(response);
    } catch (error) {
      console.error("Appwrite error: update new Data", error);
      if (isAppwriteConflictError(error)) {
        throw new Error("Module ID already exists for this trade and subject");
      }
      throw new Error(`Error: ${error.message.split(".")[0]}`);
    }
  }

  /**
   * Soft-archive a module (`isActive = false`) so linked questions stay intact.
   */
  async archiveNewModulesData(moduleDocId) {
    try {
      const response = await this.database.updateRow({
        databaseId: conf.databaseId,
        tableId: conf.newModulesDataCollectionId,
        rowId: moduleDocId,
        data: { isActive: false },
      });
      return parseModuleRow(response);
    } catch (error) {
      console.error("Appwrite error: archive module", error);
      throw new Error(`Error: ${error.message.split(".")[0]}`);
    }
  }

  /**
   * Restore a previously archived module (`isActive = true`).
   */
  async restoreNewModulesData(moduleDocId) {
    try {
      const response = await this.database.updateRow({
        databaseId: conf.databaseId,
        tableId: conf.newModulesDataCollectionId,
        rowId: moduleDocId,
        data: { isActive: true },
      });
      return parseModuleRow(response);
    } catch (error) {
      console.error("Appwrite error: restore module", error);
      throw new Error(`Error: ${error.message.split(".")[0]}`);
    }
  }

  /**
   * Persist updated `sortOrder` values without changing `$id` or `moduleId`.
   */
  async reorderModules(orderedModules = []) {
    if (!Array.isArray(orderedModules) || orderedModules.length === 0) {
      return [];
    }

    const updatedRows = [];
    const batchSize = 5;
    const updates = orderedModules
      .map((mod, idx) => {
        const nextOrder =
          typeof mod.targetSortOrder === "number" && Number.isFinite(mod.targetSortOrder)
            ? mod.targetSortOrder
            : idx + 1;
        return { mod, nextOrder };
      })
      .filter(({ mod, nextOrder }) => mod?.$id && mod.sortOrder !== nextOrder);

    for (let i = 0; i < updates.length; i += batchSize) {
      const slice = updates.slice(i, i + batchSize);
      const results = await Promise.all(
        slice.map(async ({ mod, nextOrder }) => {
          const row = await this.database.updateRow({
            databaseId: conf.databaseId,
            tableId: conf.newModulesDataCollectionId,
            rowId: mod.$id,
            data: { sortOrder: nextOrder },
          });
          return parseModuleRow(row);
        }),
      );
      updatedRows.push(...results);
    }

    return updatedRows;
  }

  /**
   * Rename a module's logical `moduleId` while keeping `$id` (`moduleDocId`) immutable
   * and syncing `questionData.moduleId` + `batch_game_settings.selectedModuleId`.
   */
  async renameModuleIdAndSyncReferences({
    moduleDocId,
    oldModuleId,
    newModuleId,
    moduleName = "",
    tradeId,
    subjectId,
    extraUpdates = {},
  }) {
    const trimmedNewId = String(newModuleId || "").trim();
    const trimmedOldId = String(oldModuleId || "").trim();
    if (!moduleDocId || !trimmedNewId) {
      throw new Error("moduleDocId and newModuleId are required to rename a module.");
    }

    // 1. Update module row ($id stays immutable)
    const updatedModule = await this.updateNewModulesData({
      ...extraUpdates,
      $id: moduleDocId,
      moduleId: trimmedNewId,
    });

    if (!trimmedOldId || trimmedOldId === trimmedNewId) {
      return {
        updatedModule,
        syncedQuestions: 0,
        syncedGameSettings: 0,
        warnings: [],
      };
    }

    const warnings = [];
    let syncedQuestions = 0;
    let syncedGameSettings = 0;

    // 2. Sync linked questionData rows (by moduleDocId or scoped legacy moduleId)
    try {
      const qFilter = buildModuleQuestionFilterQuery(
        { $id: moduleDocId, moduleId: trimmedOldId },
        Query,
      );
      const baseQueries = [];
      if (tradeId) baseQueries.push(Query.equal("tradeId", tradeId));
      if (subjectId) baseQueries.push(Query.equal("subjectId", subjectId));
      if (qFilter) baseQueries.push(qFilter);

      let offset = 0;
      const limit = 100;
      const questionsToUpdate = [];
      while (true) {
        const res = await this.database.listRows({
          databaseId: conf.databaseId,
          tableId: conf.quesCollectionId,
          queries: [...baseQueries, Query.limit(limit), Query.offset(offset)],
        });
        const rows = res.rows || res.documents || [];
        rows.forEach((q) => {
          if (q.moduleId !== trimmedNewId || q.moduleDocId !== moduleDocId) {
            questionsToUpdate.push(q);
          }
        });
        if (rows.length < limit) break;
        offset += rows.length;
      }

      const chunkSize = 5;
      for (let i = 0; i < questionsToUpdate.length; i += chunkSize) {
        const slice = questionsToUpdate.slice(i, i + chunkSize);
        await Promise.all(
          slice.map((q) =>
            this.database.updateRow({
              databaseId: conf.databaseId,
              tableId: conf.quesCollectionId,
              rowId: q.$id,
              data: {
                moduleId: trimmedNewId,
                moduleDocId,
              },
            }),
          ),
        );
        syncedQuestions += slice.length;
      }
    } catch (qErr) {
      console.warn("[ModuleServices] Question sync warning after moduleId rename:", qErr);
      warnings.push(`Question sync partial: ${qErr.message}`);
    }

    // 3. Sync batch_game_settings.selectedModuleId where module filter matches oldModuleId
    try {
      let offset = 0;
      const limit = 100;
      const matchingSettings = [];
      while (true) {
        const res = await this.database.listRows({
          databaseId: conf.databaseId,
          tableId: "batch_game_settings",
          queries: [Query.equal("questionFilter", "module"), Query.limit(limit), Query.offset(offset)],
        });
        const rows = res.rows || res.documents || [];
        rows.forEach((row) => {
          const rewritten = replaceModuleIdInGameConfig(
            row.selectedModuleId || "",
            row.selectedModuleName || "",
            trimmedOldId,
            trimmedNewId,
            moduleName || updatedModule?.moduleName || "",
          );
          if (rewritten.changed) {
            matchingSettings.push({ rowId: row.$id, rewritten });
          }
        });
        if (rows.length < limit) break;
        offset += rows.length;
      }

      for (const item of matchingSettings) {
        try {
          await this.database.updateRow({
            databaseId: conf.databaseId,
            tableId: "batch_game_settings",
            rowId: item.rowId,
            data: {
              selectedModuleId: item.rewritten.selectedModuleId,
              selectedModuleName: item.rewritten.selectedModuleName,
            },
          });
          syncedGameSettings += 1;
        } catch (rowErr) {
          warnings.push(`Game settings row ${item.rowId}: ${rowErr.message}`);
        }
      }
    } catch (gsErr) {
      console.warn("[ModuleServices] batch_game_settings sync warning:", gsErr);
      warnings.push(`Game settings sync partial: ${gsErr.message}`);
    }

    return {
      updatedModule,
      syncedQuestions,
      syncedGameSettings,
      warnings,
    };
  }

  async addMultipleModulesData(modulesDataArray) {
    try {
      const module = modulesDataArray[0];
      const existingModules = await this.getNewModulesData(
        module.tradeId,
        module.subjectId,
        module.year,
      );

      const existingModuleIds = new Set(
        existingModules.map((doc) => doc.moduleId),
      );
      const modulesToAdd = [];
      const modulesToUpdate = [];

      for (const newModuleData of modulesDataArray) {
        const moduleExists = existingModuleIds.has(newModuleData.moduleId);
        if (moduleExists) {
          modulesToUpdate.push(
            existingModules.find(
              (itm) => itm.moduleId === newModuleData.moduleId,
            ),
          );
        } else {
          modulesToAdd.push(newModuleData);
        }
      }

      const addPromises = modulesToAdd.map((newModuleData) =>
        this.createNewModulesData(newModuleData),
      );
      const finalResponses = await Promise.all([...addPromises]);

      return finalResponses;
    } catch (error) {
      console.error("Appwrite error: add multiple new Data", error);
      throw new Error(`Error: ${error.message.split(".")[0]}`);
    }
  }

  async deleteNewModulesData(moduleId) {
    try {
      return await this.database.deleteRow({
        databaseId: conf.databaseId,
        tableId: conf.newModulesDataCollectionId,
        rowId: moduleId,
      });
    } catch (error) {
      console.error("Appwrite error: delete new Data", error);
      throw new Error(`Error: ${error.message.split(".")[0]}`);
    }
  }
}

export const moduleServices = new ModuleServices();
export default moduleServices;
