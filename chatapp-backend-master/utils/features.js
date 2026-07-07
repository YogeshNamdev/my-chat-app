import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import { v4 as uuid } from "uuid";
import fs from "fs/promises";
import path from "path";
import { getSockets } from "../lib/helper.js";

const uploadsRoot = path.resolve(process.cwd(), "uploads");
const avatarsDir = path.join(uploadsRoot, "avatars");
const attachmentsDir = path.join(uploadsRoot, "attachments");

const getFileExtension = (filename = "") => {
  const dotIndex = filename.lastIndexOf(".");
  return dotIndex === -1 ? "" : filename.slice(dotIndex).toLowerCase();
};

const IMAGE_EXTENSIONS = new Set([
  ".bmp",
  ".gif",
  ".jpeg",
  ".jpg",
  ".png",
  ".svg",
  ".tif",
  ".tiff",
  ".webp",
]);

const AUDIO_EXTENSIONS = new Set([".aac", ".m4a", ".mp3", ".ogg", ".wav"]);

const VIDEO_EXTENSIONS = new Set([
  ".avi",
  ".mkv",
  ".mov",
  ".mp4",
  ".ogg",
  ".webm",
]);

const getLocalResourceType = (mimetype = "", extension = "") => {
  if (mimetype.startsWith("image/")) return "image";
  if (mimetype.startsWith("video/")) return "video";
  if (mimetype.startsWith("audio/")) return "audio";
  if (IMAGE_EXTENSIONS.has(extension)) return "image";
  if (AUDIO_EXTENSIONS.has(extension)) return "audio";
  if (VIDEO_EXTENSIONS.has(extension)) return "video";

  return "file";
};

const getAttachmentType = (mimetype = "", extension = "") => {
  if (mimetype.startsWith("image/")) return "image";
  if (mimetype.startsWith("video/")) return "video";
  if (mimetype.startsWith("audio/")) return "audio";
  if (IMAGE_EXTENSIONS.has(extension)) return "image";
  if (AUDIO_EXTENSIONS.has(extension)) return "audio";
  if (VIDEO_EXTENSIONS.has(extension)) return "video";

  if (extension === ".pdf") return "pdf";
  if (extension === ".csv") return "csv";
  if (extension === ".ods") return "ods";
  if (extension === ".doc" || extension === ".docx") return "word";
  if (extension === ".xls" || extension === ".xlsx") return "excel";

  return "file";
};

const SESSION_MAX_AGE_MS = 2 * 60 * 60 * 1000;
const SESSION_EXPIRES_IN = "2h";
const secureCookie =
  process.env.COOKIE_SECURE?.toLowerCase() === "true" ||
  (!process.env.COOKIE_SECURE &&
    /^https:\/\//i.test(process.env.CLIENT_URL || process.env.PUBLIC_BASE_URL || ""));

const cookieOptions = {
  maxAge: SESSION_MAX_AGE_MS,
  sameSite: secureCookie ? "none" : "lax",
  httpOnly: true,
  secure: secureCookie,
};

const connectDB = (uri, dbName) => {
  mongoose
    .connect(uri, { dbName })
    .then((data) =>
      console.log(`Connected to DB: ${data.connection.host}/${dbName}`)
    )
    .catch((err) => {
      throw err;
    });
};

const sendToken = (res, user, code, message) => {
  const token = jwt.sign({ _id: user._id }, process.env.JWT_SECRET, {
    expiresIn: SESSION_EXPIRES_IN,
  });
  const responseUser =
    typeof user.toObject === "function" ? user.toObject() : user;

  if (responseUser.avatar) {
    responseUser.avatar = normalizeLocalStorageAttachment(responseUser.avatar);
  }

  return res.status(code).cookie("chattu-token", token, cookieOptions).json({
    success: true,
    user: responseUser,
    message,
  });
};

const emitEvent = (req, event, users, data) => {
  const io = req.app.get("io");
  const usersSocket = getSockets(users);
  io.to(usersSocket).emit(event, data);
};

const normalizePublicBaseUrl = (url = "") => {
  const trimmedUrl = url.trim();
  if (!trimmedUrl) return "";

  const urlWithProtocol = /^https?:\/\//i.test(trimmedUrl)
    ? trimmedUrl
    : `http://${trimmedUrl}`;

  return urlWithProtocol.replace(/\/+$/, "");
};

const getPublicBaseUrl = () => {
  const configuredUrl =
    process.env.PUBLIC_BASE_URL ||
    process.env.SERVER_URL ||
    process.env.API_PUBLIC_URL;
  if (configuredUrl) return normalizePublicBaseUrl(configuredUrl);

  const port = process.env.PORT || 3001;
  return `http://localhost:${port}`;
};

const ensureUploadDirectories = async () => {
  await Promise.all([
    fs.mkdir(avatarsDir, { recursive: true }),
    fs.mkdir(attachmentsDir, { recursive: true }),
  ]);
};

const getUploadUrl = (publicId) =>
  `${getPublicBaseUrl()}/uploads/${publicId.replaceAll("\\", "/")}`;

const getLocalPublicIdFromUrl = (url = "") => {
  if (!url) return "";

  try {
    const { pathname } = new URL(url);
    const uploadsIndex = pathname.indexOf("/uploads/");
    return uploadsIndex === -1
      ? ""
      : decodeURIComponent(pathname.slice(uploadsIndex + "/uploads/".length));
  } catch {
    const uploadsIndex = url.indexOf("/uploads/");
    return uploadsIndex === -1
      ? ""
      : url.slice(uploadsIndex + "/uploads/".length);
  }
};

const normalizeLocalStorageAttachment = (attachment = {}) => {
  if (!attachment || typeof attachment !== "object") return attachment;

  const plainAttachment =
    typeof attachment.toObject === "function" ? attachment.toObject() : attachment;
  const publicId =
    plainAttachment.public_id || getLocalPublicIdFromUrl(plainAttachment.url);
  if (!publicId) return plainAttachment;

  return {
    ...plainAttachment,
    public_id: plainAttachment.public_id || publicId,
    url: getUploadUrl(publicId),
  };
};

const normalizeLocalStorageAttachments = (attachments = []) =>
  attachments.map((attachment) => normalizeLocalStorageAttachment(attachment));

const getLocalStorageFileUrl = (file = {}) =>
  normalizeLocalStorageAttachment(file)?.url || "";

const saveFilesToLocalStorage = async (files = [], folder = "attachments") => {
  await ensureUploadDirectories();

  const targetDir = folder === "avatars" ? avatarsDir : attachmentsDir;

  try {
    return await Promise.all(
      files.map(async (file) => {
        const extension = getFileExtension(file.originalname);
        const resourceType = getLocalResourceType(file.mimetype, extension);
        const storedName = `${uuid()}${extension || ""}`;
        const publicId = `${folder}/${storedName}`;
        const filePath = path.join(targetDir, storedName);

        await fs.writeFile(filePath, file.buffer);

        return {
          public_id: publicId,
          url: getUploadUrl(publicId),
          original_name: file.originalname,
          extension,
          mimetype: file.mimetype,
          bytes: file.size,
          resource_type: resourceType,
          file_type: getAttachmentType(file.mimetype, extension),
          storage_provider: "local",
        };
      })
    );
  } catch (err) {
    throw new Error(`Error saving files locally: ${err.message}`);
  }
};

const uploadFilesToLocalStorage = (files = []) =>
  saveFilesToLocalStorage(files, "attachments");

const uploadAvatarsToLocalStorage = (files = []) =>
  saveFilesToLocalStorage(files, "avatars");

const deleteFilesFromLocalStorage = async (attachments = []) => {
  if (!attachments?.length) return;

  await ensureUploadDirectories();

  await Promise.all(
    attachments.map(async (attachment) => {
      const publicId =
        typeof attachment === "string" ? attachment : attachment.public_id;

      if (!publicId || publicId.startsWith("http")) return null;

      const normalizedPublicId = publicId.replaceAll("\\", "/");
      const filePath = path.resolve(uploadsRoot, normalizedPublicId);
      if (!filePath.startsWith(uploadsRoot)) return null;

      return fs.rm(filePath, { force: true }).catch(() => null);
    })
  );
};

const getUploadsRoot = () => uploadsRoot;

export {
  connectDB,
  sendToken,
  cookieOptions,
  emitEvent,
  deleteFilesFromLocalStorage,
  getUploadsRoot,
  getLocalStorageFileUrl,
  normalizeLocalStorageAttachment,
  normalizeLocalStorageAttachments,
  uploadAvatarsToLocalStorage,
  uploadFilesToLocalStorage,
  SESSION_EXPIRES_IN,
};
