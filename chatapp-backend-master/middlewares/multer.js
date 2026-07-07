import multer from "multer";
import { ErrorHandler } from "../utils/utility.js";

const DOCUMENT_MIME_TYPES = new Set([
  "application/pdf",
  "text/csv",
  "application/csv",
  "text/plain",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.oasis.opendocument.spreadsheet",
  "application/octet-stream",
]);

const DOCUMENT_EXTENSIONS = new Set([
  ".csv",
  ".doc",
  ".docx",
  ".ods",
  ".pdf",
  ".xls",
  ".xlsx",
]);

const MEDIA_EXTENSIONS = new Set([
  ".aac",
  ".avi",
  ".bmp",
  ".gif",
  ".jpeg",
  ".jpg",
  ".m4a",
  ".mkv",
  ".mov",
  ".mp3",
  ".mp4",
  ".ogg",
  ".png",
  ".svg",
  ".tif",
  ".tiff",
  ".wav",
  ".webm",
  ".webp",
]);

const getExtension = (filename = "") => {
  const dotIndex = filename.lastIndexOf(".");
  return dotIndex === -1 ? "" : filename.slice(dotIndex).toLowerCase();
};

const isAllowedAttachment = (file) => {
  const mimetype = file.mimetype || "";
  const extension = getExtension(file.originalname);

  if (mimetype.startsWith("image/")) return true;
  if (mimetype.startsWith("audio/")) return true;
  if (mimetype.startsWith("video/")) return true;
  if (mimetype === "application/octet-stream" && MEDIA_EXTENSIONS.has(extension))
    return true;

  return (
    DOCUMENT_EXTENSIONS.has(extension) && DOCUMENT_MIME_TYPES.has(mimetype)
  );
};

const attachmentFileFilter = (req, file, cb) => {
  if (isAllowedAttachment(file)) return cb(null, true);

  return cb(
    new ErrorHandler(
      "Unsupported attachment type. Allowed: Excel, CSV, ODS, Word, PDF, images, audio, and video.",
      400
    )
  );
};

const avatarFileFilter = (req, file, cb) => {
  if (file.mimetype?.startsWith("image/")) return cb(null, true);

  return cb(new ErrorHandler("Avatar must be an image file.", 400));
};

const multerUpload = multer({
  limits: {
    fileSize: 1024 * 1024 * 5,
  },
  fileFilter: avatarFileFilter,
});

const attachmentUpload = multer({
  limits: {
    fileSize: 1024 * 1024 * 5,
  },
  fileFilter: attachmentFileFilter,
});

const singleAvatar = multerUpload.single("avatar");

const attachmentsMulter = attachmentUpload.array("files", 5);

export { singleAvatar, attachmentsMulter };
