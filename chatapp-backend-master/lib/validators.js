import { body, param, validationResult } from "express-validator";
import { ErrorHandler } from "../utils/utility.js";

const validateHandler = (req, res, next) => {
  const errors = validationResult(req);

  const errorMessages = errors
    .array()
    .map((error) => error.msg)
    .join(", ");

  if (errors.isEmpty()) return next();
  else next(new ErrorHandler(errorMessages, 400));
};

const registerValidator = () => [
  body("name", "Please Enter Name").notEmpty(),
  body("username", "Please Enter Username").notEmpty(),
  body("employeeId", "Please Enter Employee ID").notEmpty(),
  body("bio", "Please Enter Bio").notEmpty(),
  body("password", "Please Enter Password").notEmpty(),
];

const loginValidator = () => [
  body("username", "Please Enter Username").notEmpty(),
  body("password", "Please Enter Password").notEmpty(),
];

const newGroupValidator = () => [
  body("name", "Please Enter Name").notEmpty(),
  body("members")
    .notEmpty()
    .withMessage("Please Enter Members")
    .isArray({ min: 2, max: 100 })
    .withMessage("Members must be 2-100"),
];

const addMemberValidator = () => [
  body("chatId", "Please Enter Chat ID").notEmpty(),
  body("members")
    .notEmpty()
    .withMessage("Please Enter Members")
    .isArray({ min: 1, max: 97 })
    .withMessage("Members must be 1-97"),
];

const removeMemberValidator = () => [
  body("chatId", "Please Enter Chat ID").notEmpty(),
  body("userId", "Please Enter User ID").notEmpty(),
];

const sendAttachmentsValidator = () => [
  body("chatId", "Please Enter Chat ID").notEmpty(),
];

const forwardMessageValidator = () => [
  body("messageId", "Please Enter Message ID").notEmpty(),
  body("chatIds")
    .notEmpty()
    .withMessage("Please select chats")
    .isArray({ min: 1 })
    .withMessage("Please select at least one chat"),
];

const editMessageValidator = () => [
  param("id", "Please Enter Message ID").notEmpty(),
  body("content", "Please enter message").notEmpty(),
  body("mentions").optional().isArray(),
];

const chatIdValidator = () => [param("id", "Please Enter Chat ID").notEmpty()];

const noteIdValidator = () => [param("id", "Please Enter Note ID").notEmpty()];

const renameValidator = () => [
  param("id", "Please Enter Chat ID").notEmpty(),
  body("name", "Please Enter New Name").notEmpty(),
];

const sendRequestValidator = () => [
  body("userId", "Please Enter User ID").notEmpty(),
];

const acceptRequestValidator = () => [
  body("requestId", "Please Enter Request ID").notEmpty(),
  body("accept")
    .notEmpty()
    .withMessage("Please Add Accept")
    .isBoolean()
    .withMessage("Accept must be a boolean"),
];

const updateProfileValidator = () => [
  body("name", "Name must be a string").optional().isString().trim(),
  body("bio", "Bio must be a string").optional().isString().trim(),
];

const noteValidator = () => [
  body("title", "Please enter note title")
    .trim()
    .notEmpty()
    .isLength({ max: 120 })
    .withMessage("Title cannot exceed 120 characters"),
  body("body", "Please enter note details")
    .trim()
    .notEmpty()
    .isLength({ max: 10000 })
    .withMessage("Note cannot exceed 10000 characters"),
  body("pinned", "Pinned must be boolean").optional().isBoolean(),
];

const updateNoteValidator = () => [
  param("id", "Please Enter Note ID").notEmpty(),
  body("title", "Title must be a string")
    .optional()
    .trim()
    .notEmpty()
    .isLength({ max: 120 })
    .withMessage("Title cannot exceed 120 characters"),
  body("body", "Note must be a string")
    .optional()
    .trim()
    .notEmpty()
    .isLength({ max: 10000 })
    .withMessage("Note cannot exceed 10000 characters"),
  body("pinned", "Pinned must be boolean").optional().isBoolean(),
];

const updatePermissionsValidator = () => [
  param("id", "Please Enter User ID").notEmpty(),
  body("permissions.createGroup", "Create group permission must be boolean")
    .optional()
    .isBoolean(),
  body("role", "Role must be user or admin").optional().isIn(["user", "admin"]),
];

const updateAdminSettingsValidator = () => [
  body("modules.reportsVisible", "Reports visibility must be boolean")
    .optional()
    .isBoolean(),
  body(
    "modules.announcementsVisible",
    "Announcements visibility must be boolean"
  )
    .optional()
    .isBoolean(),
  body(
    "media.cloudinaryVisible",
    "Cloudinary visibility must be boolean"
  )
    .optional()
    .isBoolean(),
];

const updateGroupAdminValidator = () => [
  param("id", "Please Enter Chat ID").notEmpty(),
  body("userId", "Please Enter User ID").notEmpty(),
  body("action", "Action must be grant or revoke").isIn(["grant", "revoke"]),
];

const announcementValidator = () => [
  body("title", "Please enter title").trim().notEmpty(),
  body("body", "Please enter announcement details").trim().notEmpty(),
  body("category", "Invalid category")
    .optional()
    .isIn(["Feature", "Update", "Announcement", "Maintenance", "Improvement"]),
  body("visible", "Visible must be boolean").optional().isBoolean(),
  body("pinned", "Pinned must be boolean").optional().isBoolean(),
  body("priority", "Priority must be a number").optional().isNumeric(),
];

const adminCreateUserValidator = () => [
  body("name", "Please Enter Name").notEmpty(),
  body("username", "Please Enter Username").notEmpty(),
  body("employeeId", "Please Enter Employee ID").notEmpty(),
  body("password", "Please Enter Password").notEmpty(),
  body("bio", "Bio must be a string").optional().isString(),
  body("role", "Role must be user or admin").optional().isIn(["user", "admin"]),
  body("permissions.createGroup", "Create group permission must be boolean")
    .optional()
    .isBoolean(),
];

const updateUserStatusValidator = () => [
  param("id", "Please Enter User ID").notEmpty(),
  body("active", "Active must be boolean").isBoolean(),
];

const updateUserPasswordValidator = () => [
  param("id", "Please Enter User ID").notEmpty(),
  body("password", "Please Enter Password").notEmpty(),
];

const adminLoginValidator = () => [
  body("secretKey", "Please Enter Secret Key").notEmpty(),
];

export {
  acceptRequestValidator,
  addMemberValidator,
  adminCreateUserValidator,
  adminLoginValidator,
  announcementValidator,
  chatIdValidator,
  editMessageValidator,
  forwardMessageValidator,
  loginValidator,
  newGroupValidator,
  noteIdValidator,
  noteValidator,
  registerValidator,
  removeMemberValidator,
  renameValidator,
  sendAttachmentsValidator,
  sendRequestValidator,
  updatePermissionsValidator,
  updateAdminSettingsValidator,
  updateGroupAdminValidator,
  updateNoteValidator,
  updateUserPasswordValidator,
  updateUserStatusValidator,
  updateProfileValidator,
  validateHandler,
};
