import { Router, type Express, type RequestHandler } from "express";
import {
  requireAuth,
  requireClientAdmin,
  requireInternalAdmin,
  requireWebhookSecret,
  requireWorkerSecret,
  requireWorkspace,
} from "../middleware/auth.js";
import { requireOwnedResource } from "../middleware/tenant.js";
import { authRateLimiter, publicDemoRateLimiter, uploadRateLimiter } from "../middleware/rateLimiters.js";
import { getLivenessRoute, getReadinessRoute } from "./health.js";
import { createPublicDemoRoute, getPublicDemoStatusRoute } from "./publicDemo.js";
import { getAnalyticsOverviewRoute } from "./analytics.js";
import {
  syncAuthUserRoute,
  getAuthMeRoute,
  registerUserRoute,
  loginUserRoute,
  sendAuthOtpRoute,
  verifyAuthOtpRoute,
  requestPasswordResetOtpRoute,
  verifyPasswordResetOtpRoute,
} from "./auth.js";
import { submitSupportTicketRoute, getSupportTicketsRoute, updateSupportTicketStatusRoute, replySupportTicketRoute } from "./support.js";
import {
  createBillingOrderRoute,
  verifyBillingPaymentRoute,
  billingWebhookRoute,
  getBillingStatusRoute,
} from "./billing.js";
import { getBusinessProfileRoute, upsertBusinessProfileRoute } from "./businessProfile.js";
import { getOnboardingRoute, saveOnboardingRoute } from "./onboarding.js";
import { getCallsRoute, getLiveCallsRoute, getCallByIdRoute, getCallTranscriptRoute, getCallRecordingRoute, streamCallRecordingRoute, callCompleteRoute, updateCallRecordingRoute, syncAllPlivoRecordingsRoute } from "./calls.js";
import { getCampaignsRoute, getCampaignLiveStatsRoute, getCampaignByIdRoute, createCampaignRoute, updateCampaignRoute, deleteCampaignRoute } from "./campaigns.js";
import { getClientByIdRoute, getClientsRoute, updateClientRoute } from "./clients.js";
import { bulkContactsRoute, deleteContactRoute, getContactByIdRoute, getContactsRoute, updateContactRoute } from "./contacts.js";
import { contactImportUpload, importContactsFileRoute, previewContactImportRoute } from "./contactImport.js";
import { createFollowUpRoute, deleteFollowUpRoute, getFollowUpsRoute, updateFollowUpRoute } from "./followUps.js";
import {
  createKnowledgeBaseEntryRoute,
  deleteKnowledgeBaseEntryRoute,
  getKnowledgeBaseEntryByIdRoute,
  getKnowledgeBaseRoute,
  updateKnowledgeBaseEntryRoute,
} from "./knowledgeBase.js";
import { deleteQueueRoute, enqueueRoute, getQueueRoute, updateQueueRoute } from "./queue.js";
import { processQueueRoute } from "./process.js";
import { ingestWorkerRecordingsRoute, cleanupWorkerQueueRoute } from "./workerIngest.js";
import {
  getUserProfileRoute,
  updateUserProfileRoute,
  updateUserPreferencesRoute,
  deleteUserAvatarRoute,
  updateWorkspaceDetailsRoute,
  exportUserProfileDataRoute,
} from "./userProfile.js";
import {
  createTestCallRoute,
  getAgentSettingsRoute,
  getLaunchEligibleContactsRoute,
  getTeamMembersRoute,
  getTestCallRoute,
  getWorkspaceSetupRoute,
  launchCampaignRoute,
  skipTestCallSetupRoute,
} from "./workspaceSetup.js";
import { getAdminProviderStatusRoute } from "./adminProviderStatus.js";
import {
  getAdminAuditLogsRoute,
  getAdminOrganizationsRoute,
  getAdminOverviewRoute,
  getAdminUsersRoute,
} from "./adminOperations.js";
import { messengerInternalRouter } from "./messengerInternal.js";
import { telemetryInternalRouter } from "./telemetryInternal.js";
import {
  getAdminTelemetryRoute,
  resolveAdminErrorRoute,
  resolveAllAdminErrorsRoute,
} from "./adminTelemetry.js";
import {
  addMessageOptOutRoute,
  deleteMessageOptOutRoute,
  getCallMessagesRoute,
  getMessageOptOutsRoute,
  getMessagesRoute,
  getWhatsAppMessagesRoute,
  sendCampaignMessagesRoute,
  sendDirectMessageRoute,
} from "./messages.js";
import { getApprovedTemplatesRoute, sendWhatsAppTemplateRoute, sendWhatsAppCampaignRoute, sendWhatsAppReplyRoute, getWhatsAppCampaignRoute, processWhatsAppCampaignRoute, requireWhatsAppWorkspace } from "./whatsappDashboard.js";

export function registerRoutes(app: Express) {
  // Liveness & Readiness endpoints (unauthenticated, probe-friendly)
  app.get("/health", getLivenessRoute);
  app.get("/health/live", getLivenessRoute);
  app.get("/health/ready", getReadinessRoute);

  const api = Router();

  // Rate-limited Auth endpoints (App JWT & Supabase access-token validation)
  api.post("/auth/register", authRateLimiter, registerUserRoute);
  api.post("/auth/login", authRateLimiter, loginUserRoute);
  api.post("/auth/otp/send", authRateLimiter, sendAuthOtpRoute);
  api.post("/auth/otp/verify", authRateLimiter, verifyAuthOtpRoute);
  api.post("/auth/password-reset/request", authRateLimiter, requestPasswordResetOtpRoute);
  api.post("/auth/password-reset/verify", authRateLimiter, verifyPasswordResetOtpRoute);
  api.post("/auth/sync", authRateLimiter, requireAuth, syncAuthUserRoute);
  api.get("/auth/me", authRateLimiter, requireAuth, getAuthMeRoute);
  // Support endpoints (via Nodemailer support@foolioo.app)
  api.post("/support/ticket", authRateLimiter, submitSupportTicketRoute);
  api.get("/support/tickets", requireAuth, requireInternalAdmin, getSupportTicketsRoute);
  api.patch("/support/tickets/:id", requireAuth, requireInternalAdmin, updateSupportTicketStatusRoute);
  api.post("/support/tickets/:id/reply", requireAuth, requireInternalAdmin, replySupportTicketRoute);
  api.get("/admin/overview", requireAuth, requireInternalAdmin, getAdminOverviewRoute);
  api.get("/admin/organizations", requireAuth, requireInternalAdmin, getAdminOrganizationsRoute);
  api.get("/admin/users", requireAuth, requireInternalAdmin, getAdminUsersRoute);
  api.get("/admin/audit-logs", requireAuth, requireInternalAdmin, getAdminAuditLogsRoute);
  api.get("/admin/provider-status", requireAuth, requireInternalAdmin, getAdminProviderStatusRoute);
  api.get("/admin/telemetry", requireAuth, requireInternalAdmin, getAdminTelemetryRoute);
  api.patch("/admin/errors/:id/resolve", requireAuth, requireInternalAdmin, resolveAdminErrorRoute);
  api.post("/admin/errors/resolve-all", requireAuth, requireInternalAdmin, resolveAllAdminErrorsRoute);

  // Billing endpoints (webhook is public, others require auth)
  api.post("/billing/webhook", billingWebhookRoute);

  // Machine-to-machine service endpoints
  api.post("/calls/complete", requireWebhookSecret, callCompleteRoute);
  api.post("/calls/recording", requireWebhookSecret, updateCallRecordingRoute);
  api.patch("/calls/recording", requireWebhookSecret, updateCallRecordingRoute);
  api.post("/queue/process", requireWorkerSecret, processQueueRoute);
  api.post("/worker/recordings/ingest", requireWorkerSecret, ingestWorkerRecordingsRoute);
  api.post("/worker/whatsapp/process", requireWorkerSecret, processWhatsAppCampaignRoute);
  api.post("/worker/queue/cleanup", requireWorkerSecret, cleanupWorkerQueueRoute);
  api.use("/internal/messenger", messengerInternalRouter);
  api.use("/internal/telemetry", telemetryInternalRouter);

  // Anonymous public demo is isolated behind the trusted frontend proxy secret.
  api.post("/public-demo", publicDemoRateLimiter, createPublicDemoRoute);
  api.get("/public-demo/:requestId", getPublicDemoStatusRoute);

  // All other API routes require a provisioned user and are scoped to that user's workspace.
  api.use(requireAuth, requireWorkspace);

  // User profile and unverified preference endpoints
  api.get("/user/profile", getUserProfileRoute);
  api.patch("/user/profile", updateUserProfileRoute);
  api.patch("/user/preferences", updateUserPreferencesRoute);
  api.delete("/user/avatar", deleteUserAvatarRoute);
  api.patch("/user/workspace", updateWorkspaceDetailsRoute);
  api.get("/user/export", exportUserProfileDataRoute);

  // Billing endpoints (authenticated)
  api.post("/billing/order", authRateLimiter, createBillingOrderRoute);
  api.post("/billing/verify", authRateLimiter, verifyBillingPaymentRoute);
  api.get("/billing/status", authRateLimiter, getBillingStatusRoute);

  // New-user setup is scoped to the authenticated workspace.
  api.get("/onboarding", getOnboardingRoute);
  api.put("/onboarding", requireClientAdmin, saveOnboardingRoute);

  // Production workspace setup configuration.
  api.get("/workspace-setup", getWorkspaceSetupRoute);
  api.get("/workspace-setup/eligible-contacts", getLaunchEligibleContactsRoute);
  api.post("/workspace-setup/test-call/skip", requireClientAdmin, skipTestCallSetupRoute);
  api.get("/agent-settings", getAgentSettingsRoute);
  api.get("/team-members", getTeamMembersRoute);
  api.post("/test-calls", requireClientAdmin, uploadRateLimiter, createTestCallRoute);
  api.get("/test-calls/:id", getTestCallRoute);

  api.get("/analytics/overview", getAnalyticsOverviewRoute);

  api.get("/contacts", getContactsRoute);
  api.get("/contacts/:id", requireOwnedResource("contacts"), getContactByIdRoute);
  api.post("/contacts/bulk", requireClientAdmin, uploadRateLimiter, bulkContactsRoute);
  api.post("/contacts/import/preview", requireClientAdmin, uploadRateLimiter, contactImportUpload, previewContactImportRoute);
  api.post("/contacts/import", requireClientAdmin, uploadRateLimiter, contactImportUpload, importContactsFileRoute);
  api.patch("/contacts/:id", requireClientAdmin, requireOwnedResource("contacts"), updateContactRoute);
  api.delete("/contacts/:id", requireClientAdmin, requireOwnedResource("contacts"), deleteContactRoute);

  api.get("/queue", getQueueRoute);
  api.post("/queue/enqueue", requireClientAdmin, enqueueRoute);
  api.patch("/queue/:id", requireClientAdmin, requireOwnedResource("callQueue"), updateQueueRoute);
  api.delete("/queue/:id", requireClientAdmin, requireOwnedResource("callQueue"), deleteQueueRoute);

  api.get("/calls", getCallsRoute);
  api.post("/calls/sync-recordings", requireClientAdmin, syncAllPlivoRecordingsRoute);
  api.get("/calls/live", getLiveCallsRoute);
  api.get("/calls/:id/transcript", requireOwnedResource("calls"), getCallTranscriptRoute);
  const requireSmsEnabled: RequestHandler = (_req, res, next) => {
    if (process.env.FEATURE_SMS_ENABLED !== "true") {
      res.status(404).json({ ok: false, error: "Messaging is currently unavailable" });
      return;
    }
    next();
  };
  api.get("/calls/:id/messages", requireSmsEnabled, requireOwnedResource("calls"), getCallMessagesRoute);
  api.get("/calls/:id/recording/stream", requireOwnedResource("calls"), streamCallRecordingRoute);
  api.get("/calls/:id/recording", requireOwnedResource("calls"), getCallRecordingRoute);
  api.get("/calls/:id", requireOwnedResource("calls"), getCallByIdRoute);

  api.get("/messages", requireSmsEnabled, getMessagesRoute);
  api.get("/messages/whatsapp", (req, res, next) => {
    if (!requireWhatsAppWorkspace(req, res)) return;
    next();
  }, getWhatsAppMessagesRoute);
  api.get("/messages/whatsapp/templates", requireClientAdmin, getApprovedTemplatesRoute);
  api.post("/messages/whatsapp/send", requireClientAdmin, sendWhatsAppTemplateRoute);
  api.post("/messages/whatsapp/reply", requireClientAdmin, sendWhatsAppReplyRoute);
  api.get("/messages/whatsapp/campaign/:id", requireClientAdmin, getWhatsAppCampaignRoute);
  api.post("/messages/whatsapp/campaign", requireClientAdmin, sendWhatsAppCampaignRoute);
  api.post("/messages/send", requireSmsEnabled, requireClientAdmin, sendDirectMessageRoute);
  api.post("/messages/campaign", requireSmsEnabled, requireClientAdmin, sendCampaignMessagesRoute);
  api.get("/messages/opt-outs", requireSmsEnabled, getMessageOptOutsRoute);
  api.post("/messages/opt-outs", requireSmsEnabled, requireClientAdmin, addMessageOptOutRoute);
  api.delete("/messages/opt-outs/:id", requireSmsEnabled, requireClientAdmin, deleteMessageOptOutRoute);

  api.get("/follow-ups", getFollowUpsRoute);
  api.post("/follow-ups", requireClientAdmin, createFollowUpRoute);
  api.patch("/follow-ups/:id", requireClientAdmin, requireOwnedResource("followUps"), updateFollowUpRoute);
  api.delete("/follow-ups/:id", requireClientAdmin, requireOwnedResource("followUps"), deleteFollowUpRoute);

  api.get("/campaigns", getCampaignsRoute);
  api.get("/campaigns/live-stats", getCampaignLiveStatsRoute);
  api.post("/campaigns/:id/launch", requireClientAdmin, uploadRateLimiter, launchCampaignRoute);
  api.get("/campaigns/:id", requireOwnedResource("campaigns"), getCampaignByIdRoute);
  api.post("/campaigns", requireClientAdmin, createCampaignRoute);
  api.patch("/campaigns/:id", requireClientAdmin, requireOwnedResource("campaigns"), updateCampaignRoute);
  api.delete("/campaigns/:id", requireClientAdmin, requireOwnedResource("campaigns"), deleteCampaignRoute);

  api.get("/business-profile", getBusinessProfileRoute);
  api.post("/business-profile", requireClientAdmin, upsertBusinessProfileRoute);
  api.put("/business-profile", requireClientAdmin, upsertBusinessProfileRoute);

  api.get("/knowledge-base", getKnowledgeBaseRoute);
  api.get("/knowledge-base/:id", requireOwnedResource("knowledgeBaseEntries"), getKnowledgeBaseEntryByIdRoute);
  api.post("/knowledge-base", requireClientAdmin, createKnowledgeBaseEntryRoute);
  api.patch("/knowledge-base/:id", requireClientAdmin, requireOwnedResource("knowledgeBaseEntries"), updateKnowledgeBaseEntryRoute);
  api.delete("/knowledge-base/:id", requireClientAdmin, requireOwnedResource("knowledgeBaseEntries"), deleteKnowledgeBaseEntryRoute);

  api.get("/clients", getClientsRoute);
  api.get("/clients/:id", requireOwnedResource("clients"), getClientByIdRoute);
  api.patch("/clients/:id", requireClientAdmin, requireOwnedResource("clients"), updateClientRoute);

  app.use("/api", api);
}
