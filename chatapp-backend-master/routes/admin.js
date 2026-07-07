import express from "express";
import {
  adminLogin,
  adminLogout,
  allChats,
  allMessages,
  allUsers,
  createAnnouncementByAdmin,
  createUserByAdmin,
  deleteAnnouncementByAdmin,
  getAdminData,
  getAdminSettings,
  getAnnouncementsByAdmin,
  getUserDetailsByAdmin,
  getPublicAnnouncements,
  getReports,
  getDashboardStats,
  getPublicSettings,
  updateAnnouncementByAdmin,
  updateAdminSettings,
  updateGroupAdminsByAdmin,
  updateGroupMembersByAdmin,
  updateUserPermissions,
  updateUserPassword,
  updateUserStatus,
} from "../controllers/admin.js";
import { getAllNotesForAdmin } from "../controllers/note.js";
import {
  adminCreateUserValidator,
  adminLoginValidator,
  announcementValidator,
  updatePermissionsValidator,
  updateAdminSettingsValidator,
  updateGroupAdminValidator,
  updateUserPasswordValidator,
  updateUserStatusValidator,
  validateHandler,
} from "../lib/validators.js";
import { adminOnly } from "../middlewares/auth.js";

const app = express.Router();

app.post("/verify", adminLoginValidator(), validateHandler, adminLogin);

app.get("/logout", adminLogout);
app.get("/announcements/public", getPublicAnnouncements);
app.get("/settings/public", getPublicSettings);

// Only Admin Can Accecss these Routes

app.use(adminOnly);

app.get("/", getAdminData);

app.route("/users").get(allUsers).post(adminCreateUserValidator(), validateHandler, createUserByAdmin);
app.get("/users/:id", getUserDetailsByAdmin);
app.put(
  "/users/:id/status",
  updateUserStatusValidator(),
  validateHandler,
  updateUserStatus
);
app.put(
  "/users/:id/password",
  updateUserPasswordValidator(),
  validateHandler,
  updateUserPassword
);
app.put(
  "/users/:id/permissions",
  updatePermissionsValidator(),
  validateHandler,
  updateUserPermissions
);
app.get("/chats", allChats);
app.put("/chats/:id/members", updateGroupMembersByAdmin);
app.put(
  "/chats/:id/group-admins",
  updateGroupAdminValidator(),
  validateHandler,
  updateGroupAdminsByAdmin
);
app.get("/messages", allMessages);
app.get("/notes", getAllNotesForAdmin);
app.get("/reports", getReports);

app
  .route("/announcements")
  .get(getAnnouncementsByAdmin)
  .post(announcementValidator(), validateHandler, createAnnouncementByAdmin);

app
  .route("/announcements/:id")
  .put(announcementValidator(), validateHandler, updateAnnouncementByAdmin)
  .delete(deleteAnnouncementByAdmin);

app
  .route("/settings")
  .get(getAdminSettings)
  .put(updateAdminSettingsValidator(), validateHandler, updateAdminSettings);

app.get("/stats", getDashboardStats);

export default app;
