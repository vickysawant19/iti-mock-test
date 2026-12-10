import { Client, Users, TablesDB, Query } from 'node-appwrite';
import { validateAppwriteKey, wrapClientWithTimeoutAndRetry } from './utils.js';
import { handleUserAction } from './userActions.js';
import { handleAttendanceAction } from './attendanceActions.js';
import { handleBatchAction } from './batchActions.js';
import {
  handleNotificationCreatedEvent,
  handleSendPush,
  handleAttendanceReminderPush,
  handleVapidDiagnostics,
} from './pushActions.js';

export default async ({ req, res, log, error }) => {
  const debugLogs = [];
  const trace = (msg) => {
    if (log) log(msg); // Original Appwrite log
    debugLogs.push(msg);
  };

  try {
    const event = req.headers['x-appwrite-event'];
    if (event) {
      trace(`Triggered by event: ${event}`);
    } else {
      const actionName = req.bodyJson?.action || 'unknown';
      trace(`Triggered by HTTP request: action="${actionName}"`);
    }

    // Validate Appwrite API key header and environment variables
    validateAppwriteKey(req.headers['x-appwrite-key']);
    if (
      !process.env.APPWRITE_FUNCTION_API_ENDPOINT ||
      !process.env.APPWRITE_FUNCTION_PROJECT_ID
    ) {
      throw new Error('Missing required environment variables');
    }

    // Initialize Appwrite client
    const client = new Client()
      .setEndpoint(process.env.APPWRITE_FUNCTION_API_ENDPOINT)
      .setProject(process.env.APPWRITE_FUNCTION_PROJECT_ID)
      .setKey(req.headers['x-appwrite-key']);

    wrapClientWithTimeoutAndRetry(client, { timeoutMs: 5500, maxAttempts: 2 });

    const tablesDB = new TablesDB(client);

    // ── Handle Scheduled Cron Trigger (Daily Attendance Push) ──
    if (req.headers['x-appwrite-trigger'] === 'schedule') {
      trace('Function triggered by schedule: broadcasting daily attendance push');
      const result = await handleAttendanceReminderPush({}, tablesDB, trace);
      return res.json({
        success: true,
        data: result,
        logs: debugLogs,
      });
    }

    // ── Handle Presence Deletion Event ──
    if (event && event.startsWith('presences.') && event.endsWith('.delete')) {
      const presence = req.bodyJson;
      if (!presence || !presence.userId) {
        throw new Error('Event body is missing presence details (userId)');
      }

      const userId = presence.userId;
      trace(`User offline event for userId: ${userId}`);

      const databaseId = process.env.DATABASE_ID || 'itimocktest';
      const userProfileCollectionId = process.env.USER_PROFILE_COLLECTION_ID || '66937340001047368f32';

      const { resolveUserProfileByUserId } = await import('./idempotencyUtils.js');

      // Locate profile row without assuming profile.$id === userId
      const { profile } = await resolveUserProfileByUserId(
        tablesDB,
        databaseId,
        userProfileCollectionId,
        userId,
        trace
      );

      if (!profile) {
        trace(`No profile found for userId: ${userId}. Skipping update.`);
        return res.json({ success: true, message: 'No profile found', logs: debugLogs });
      }

      trace(`Updating lastseen for profile: ${profile.$id}`);

      const updatedProfile = await tablesDB.updateRow({
        databaseId,
        tableId: userProfileCollectionId,
        rowId: profile.$id,
        data: {
          lastseen: new Date().toISOString()
        }
      });

      trace(`Successfully updated lastseen to ${updatedProfile.lastseen}`);
      return res.json({
        success: true,
        data: {
          profileId: profile.$id,
          lastseen: updatedProfile.lastseen,
        },
        logs: debugLogs,
      });
    }

    // ── Handle Notification Created Event (Real Web Push Dispatch) ──
    if (event && event.includes('notifications') && event.includes('create')) {
      const notifDoc = req.bodyJson;
      trace(`Notification create event received: id=${notifDoc?.$id} type=${notifDoc?.type}`);
      const pushResult = await handleNotificationCreatedEvent(notifDoc, tablesDB, trace);
      return res.json({
        success: true,
        data: pushResult,
        logs: debugLogs,
      });
    }

    // ── Existing HTTP Execution Logic ──
    if (!req.bodyJson) {
      throw new Error('Request body is required');
    }

    const { action } = req.bodyJson;
    if (!action) {
      throw new Error('Action is required');
    }

    const users = new Users(client);
    let response = null;

    // Push Notification Actions
    if (action === 'send_push') {
      response = await handleSendPush(req.bodyJson, tablesDB, trace);
    } else if (action === 'send_attendance_reminder') {
      response = await handleAttendanceReminderPush(req.bodyJson, tablesDB, trace);
    } else if (action === 'diagnose_vapid') {
      response = await handleVapidDiagnostics(req.bodyJson, tablesDB, trace);
    }

    // Check if the action belongs to user management
    if (response === null) {
      response = await handleUserAction(action, req, res, users, log, trace);
    }

    // Check if the action belongs to batch management
    if (response === null) {
      response = await handleBatchAction(action, req, res, client, log, trace);
    }

    // If not user or batch action, check if it belongs to attendance/statistics
    if (response === null) {
      response = await handleAttendanceAction(action, req, res, client, tablesDB, trace, error);
    }

    if (response === null) {
      throw new Error('Invalid action specified');
    }

    return res.json({
      success: true,
      data: response,
      logs: debugLogs,
    });
  } catch (err) {
    if (error) error(`Error performing action: ${err}`);
    return res.json(
      {
        success: false,
        error: err.message,
        logs: debugLogs,
      },
      400
    );
  }
};
