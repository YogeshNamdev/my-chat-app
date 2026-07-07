import express from "express";
import {
  acceptFriendRequest,
  getMyAnnouncements,
  getMyFriends,
  getMyNotifications,
  getMyPendingAnnouncements,
  getMyProfile,
  getUserProfile,
  login,
  logout,
  markAnnouncementAsRead,
  newUser,
  searchUser,
  sendFriendRequest,
  updateMyProfile,
} from "../controllers/user.js";
import {
  acceptRequestValidator,
  loginValidator,
  registerValidator,
  sendRequestValidator,
  updateProfileValidator,
  validateHandler,
} from "../lib/validators.js";
import { isAuthenticated } from "../middlewares/auth.js";
import { singleAvatar } from "../middlewares/multer.js";

const app = express.Router();

app.post("/new", singleAvatar, registerValidator(), validateHandler, newUser);
app.post("/login", loginValidator(), validateHandler, login);

// After here user must be logged in to access the routes

app.use(isAuthenticated);

app.get("/me", getMyProfile);
app.put(
  "/me",
  singleAvatar,
  updateProfileValidator(),
  validateHandler,
  updateMyProfile
);

app.get("/logout", logout);

app.get("/search", searchUser);

app.get("/profile/:id", getUserProfile);

app.put(
  "/sendrequest",
  sendRequestValidator(),
  validateHandler,
  sendFriendRequest
);

app.put(
  "/acceptrequest",
  acceptRequestValidator(),
  validateHandler,
  acceptFriendRequest
);

app.get("/notifications", getMyNotifications);

app.get("/friends", getMyFriends);

app.get("/announcements", getMyAnnouncements);
app.get("/announcements/pending", getMyPendingAnnouncements);
app.put("/announcements/:id/read", markAnnouncementAsRead);

export default app;
