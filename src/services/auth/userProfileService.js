import { Query } from "appwrite";
import conf from "../../config/config";
import { appwriteClientService as appwriteService } from "../core/appwriteClient";
import { checkProfileCompletion } from "../../utils/profileCompletion";
import { createUserProfileOps } from "./userProfileCore";

export class UserProfileService {
  constructor() {
    this.client = appwriteService.getClient();
    this.database = appwriteService.getTablesDB();
    this._ops = createUserProfileOps({
      database: this.database,
      Query,
      getDatabaseId: () => conf.databaseId,
      getCollectionId: () => conf.userProfilesCollectionId,
      checkProfileCompletion,
    });
    this.profileCache = this._ops.profileCache;
    this.profileRequests = this._ops.profileRequests;
  }

  async findProfileByUserId(userId) {
    return this._ops.findProfileByUserId(userId);
  }

  async getOrCreateUserProfile(data, options) {
    return this._ops.getOrCreateUserProfile(data, options);
  }

  async saveUserProfile(userId, data) {
    return this._ops.saveUserProfile(userId, data);
  }

  async createUserProfile(data) {
    return this._ops.createUserProfile(data);
  }

  /**
   * Creates a minimal stub profile for a user who exists in Auth but not in userProfile.
   * Useful when a teacher adds/requests a student who hasn't completed onboarding.
   */
  async createStubProfile(userId, name, email) {
    return this._ops.createStubProfile(userId, name, email);
  }

  /**
   * Full-field update — only safe to call when you have ALL fields available
   * (e.g. when saving the entire profile form).
   */
  async updateUserProfile(profileId, data) {
    return this._ops.updateUserProfile(profileId, data);
  }

  /**
   * Patch update — sends ONLY the provided fields to Appwrite.
   */
  async patchUserProfile(profileId, fields) {
    return this._ops.patchUserProfile(profileId, fields);
  }

  async deleteUserProfile(profileId) {
    try {
      this.profileCache.clear();
      return await this.database.deleteRow({
        databaseId: conf.databaseId,
        tableId: conf.userProfilesCollectionId,
        rowId: profileId
      });
    } catch (error) {
      console.error("Appwrite error: deleting user profile:", error);
      throw new Error(`Error: ${error.message.split(".")[0]}`);
    }
  }

  async getBatchUserProfile(query) {
    try {
      const userProfiles = await this.database.listRows({
        databaseId: conf.databaseId,
        tableId: conf.userProfilesCollectionId,
        queries: [...query]
      });

      if (userProfiles && userProfiles.rows) {
        userProfiles.rows.forEach(p => {
          if (p.userId) {
            this.profileCache.set(p.userId, p);
          }
        });
      }

      return userProfiles.rows;
    } catch (error) {
      console.error("Appwrite error: get batch user profiles:", error);
      throw new Error(`Error: ${error.message.split(".")[0]}`);
    }
  }

  /**
   * Fetch user profiles for an array of userIds and return a Map of userId -> profile.
   */
  async getProfilesByUserIds(userIds = []) {
    if (!userIds || userIds.length === 0) return new Map();

    const map = new Map();
    const missingIds = [];

    userIds.forEach((uid) => {
      if (this.profileCache.has(uid)) {
        const cached = this.profileCache.get(uid);
        if (cached) map.set(uid, cached);
      } else {
        missingIds.push(uid);
      }
    });

    if (missingIds.length === 0) return map;

    try {
      const fetchedProfiles = await this.getBatchUserProfile([
        Query.equal("userId", missingIds),
        Query.limit(Math.min(100, missingIds.length || 100)),
      ]);

      (fetchedProfiles || []).forEach((p) => {
        if (p.userId) {
          map.set(p.userId, p);
        }
      });
    } catch (error) {
      console.error("Appwrite error: getProfilesByUserIds:", error);
    }

    return map;
  }

  async getUserProfile(userId) {
    return this._ops.getUserProfile(userId);
  }

  clearCache() {
    this._ops.clearCache();
  }

  async getProfilesByBatchId() {
    console.warn("DEPRECATED: getProfilesByBatchId called. Returning empty array [] to prevent schema crash.");
    return [];
  }
}

export const userProfileService = new UserProfileService();
export default userProfileService;
