import { ID, Query } from "appwrite";
import conf from "../../config/config";
import { appwriteClientService as appwriteService } from "../core/appwriteClient";
import { isAppwriteConflictError } from "../../utils/appwriteIdempotency";

export class TradeService {
  constructor() {
    this.client = appwriteService.getClient();
    this.database = appwriteService.getTablesDB();
  }

  async getTrade(id) {
    try {
      return await this.database.getRow({
        databaseId: conf.databaseId,
        tableId: conf.tradeCollectionId,
        rowId: id
      });
    } catch (error) {
      console.log("Appwrite error: get Trade:", error);
      return false;
    }
  }

  async createTrade(tradeData) {
    const { tradeName, tradeCode, duration, description, isActive } = tradeData;
    try {
      const existingTrades = await this.database.listRows({
        databaseId: conf.databaseId,
        tableId: conf.tradeCollectionId,
        queries: [Query.equal("tradeName", tradeName)]
      });

      if (existingTrades.total > 0) {
        throw new Error(
          "The trade with the specified name already exists.",
        );
      }

      const trimmedCode = tradeCode ? String(tradeCode).trim() : "";
      if (trimmedCode) {
        const existingCode = await this.database.listRows({
          databaseId: conf.databaseId,
          tableId: conf.tradeCollectionId,
          queries: [Query.equal("tradeCode", trimmedCode), Query.limit(1)],
        });
        if (existingCode.total > 0) {
          throw new Error(
            "A trade with the specified trade code already exists.",
          );
        }
      }

      const documentData = {
        tradeName,
        tradeCode: trimmedCode,
        duration: parseInt(duration) || 1,
        description: description || "",
        isActive: isActive ?? true,
      };

      return await this.database.createRow({
        databaseId: conf.databaseId,
        tableId: conf.tradeCollectionId,
        rowId: ID.unique(),
        data: documentData
      });
    } catch (error) {
      if (isAppwriteConflictError(error)) {
        const dupErr = new Error(
          "A trade with this name or trade code already exists."
        );
        dupErr.code = 409;
        dupErr.cause = error;
        throw dupErr;
      }
      throw new Error(`${error.message}`);
    }
  }

  async updateTrade(id, updatedData) {
    try {
      const documentData = { ...updatedData };
      if (documentData.duration) {
        documentData.duration = parseInt(documentData.duration);
      }
      return await this.database.updateRow({
        databaseId: conf.databaseId,
        tableId: conf.tradeCollectionId,
        rowId: id,
        data: documentData
      });
    } catch (error) {
      console.log("Appwrite error: update Trade:", error);
      if (isAppwriteConflictError(error)) {
        const dupErr = new Error(
          "A trade with this name or trade code already exists."
        );
        dupErr.code = 409;
        dupErr.cause = error;
        throw dupErr;
      }
      return false;
    }
  }

  async deleteTrade(id) {
    try {
      await this.database.deleteRow({
        databaseId: conf.databaseId,
        tableId: conf.tradeCollectionId,
        rowId: id
      });
      return true;
    } catch (error) {
      console.log("Appwrite error: delete Trade:", error);
      return false;
    }
  }

  async listTrades(
    queries = [Query.orderDesc("$createdAt"), Query.limit(100)],
  ) {
    try {
      return await this.database.listRows({
        databaseId: conf.databaseId,
        tableId: conf.tradeCollectionId,
        queries: queries
      });
    } catch (error) {
      console.error("Appwrite error: fetching Trades:", error);
      throw new Error(`Error: ${error.message.split(".")[0]}`);
    }
  }
}

export const tradeService = new TradeService();
export default tradeService;
