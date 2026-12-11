import { Query, ID } from "appwrite";
import conf from "../../config/config";
import { appwriteClientService as appwriteService } from "../core/appwriteClient";
import PermissionBuilder from "../../utils/permissionBuilder";
import {
  isAppwriteConflictError,
  makeDeterministicRowId,
} from "../../utils/appwriteIdempotency";

export class DailyDiaryService {
  constructor() {
    this.client = appwriteService.getClient();
    this.database = appwriteService.getTablesDB();
    this.collectionId = conf.dailyDiaryCollectionId;
  }

  async getDatesByPracticalNumber(batchId, practicalNumber) {
    try {
      const queries = [
        Query.equal("batchId", batchId),
        Query.contains("practicalNumbers", [practicalNumber.toString()]),
        Query.limit(100),
      ];

      const res = await this.database.listRows({
        databaseId: conf.databaseId,
        tableId: this.collectionId,
        queries: queries
      });
      const rows = res.rows || res.documents || [];
      return rows.map((doc) => doc.date);
    } catch (error) {
      console.error(
        `Appwrite error fetching dates for practical ${practicalNumber}:`,
        error,
      );
      return [];
    }
  }

  async createRow(data, teamId = null) {
    try {
      const activeTeamId = teamId || data.teamId;
      const permissions = activeTeamId ? PermissionBuilder.diary(activeTeamId) : undefined;
      const hasCompositeKey = Boolean(data?.batchId && data?.date);

      const findExisting = async () => {
        if (!hasCompositeKey) return null;
        const existing = await this.database.listRows({
          databaseId: conf.databaseId,
          tableId: this.collectionId,
          queries: [
            Query.equal("batchId", data.batchId),
            Query.equal("date", data.date),
            Query.limit(1),
          ],
        });
        return existing?.rows?.[0] || existing?.documents?.[0] || null;
      };

      const existing = await findExisting();
      if (existing?.$id) {
        return await this.updateRow(existing.$id, data);
      }

      const rowId = hasCompositeKey
        ? makeDeterministicRowId("dd", data.batchId, data.date)
        : ID.unique();

      try {
        return await this.database.createRow({
          databaseId: conf.databaseId,
          tableId: this.collectionId,
          rowId,
          data: {
            ...data,
          },
          permissions: permissions,
        });
      } catch (createErr) {
        if (!isAppwriteConflictError(createErr) || !hasCompositeKey) {
          throw createErr;
        }
        const raced = await findExisting();
        if (raced?.$id) {
          return await this.updateRow(raced.$id, data);
        }
        const conflictErr = new Error(
          "A daily diary entry already exists for this batch and date."
        );
        conflictErr.code = 409;
        conflictErr.cause = createErr;
        throw conflictErr;
      }
    } catch (error) {
      console.error("Appwrite error: creating daily diary entry:", error);
      throw new Error(error?.code === 409 ? error.message : `Error: ${error.message.split(".")[0]}`);
    }
  }

  async updateRow(rowId, updatedData) {
    try {
      return await this.database.updateRow({
        databaseId: conf.databaseId,
        tableId: this.collectionId,
        rowId: rowId,
        data: updatedData
      });
    } catch (error) {
      console.error("Appwrite error: updating daily diary entry:", error);
      throw new Error(`Error: ${error.message.split(".")[0]}`);
    }
  }

  async deleteRow(rowId) {
    try {
      return await this.database.deleteRow({
        databaseId: conf.databaseId,
        tableId: this.collectionId,
        rowId: rowId
      });
    } catch (error) {
      console.error("Appwrite error: deleting daily diary entry:", error);
      throw new Error(`Error: ${error.message.split(".")[0]}`);
    }
  }

  // Modern entry aliases
  async createEntry(data, teamId = null) {
    return await this.createRow(data, teamId);
  }

  async updateEntry(rowId, updatedData) {
    return await this.updateRow(rowId, updatedData);
  }

  async deleteEntry(rowId) {
    return await this.deleteRow(rowId);
  }

  // Legacy method aliases for backward compatibility
  async createDocument(data, teamId = null) {
    return await this.createRow(data, teamId);
  }

  async updateDocument(documentId, updatedData) {
    return await this.updateRow(documentId, updatedData);
  }

  async deleteDocument(documentId) {
    return await this.deleteRow(documentId);
  }

  async getBatchInstructorDiary(batchId, instructorId, startDate, endDate) {
    try {
      const baseQueries = [
        Query.equal("batchId", batchId),
        Query.orderAsc("date"),
      ];

      if (instructorId) {
        // Query.equal("instructorId", instructorId) is optional
      }

      if (startDate && endDate) {
        baseQueries.push(Query.greaterThanEqual("date", startDate));
        baseQueries.push(Query.lessThanEqual("date", endDate));
      }

      const allRows = [];
      const pageSize = 100;
      let offset = 0;

      while (offset < 2000) {
        const res = await this.database.listRows({
          databaseId: conf.databaseId,
          tableId: this.collectionId,
          queries: [...baseQueries, Query.limit(pageSize), Query.offset(offset)],
        });
        const chunk = res.rows || res.documents || [];
        allRows.push(...chunk);
        if (chunk.length < pageSize) break;
        offset += pageSize;
      }

      return allRows;
    } catch (error) {
      console.error("Appwrite error: fetching daily diary:", error);
      return [];
    }
  }
}

export const dailyDiaryService = new DailyDiaryService();
export default dailyDiaryService;
