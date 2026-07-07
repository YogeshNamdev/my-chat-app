import moment from "moment";

const CLOUDINARY_VISIBILITY_STORAGE_KEY = "CHATTU_CLOUDINARY_VISIBLE";

const isCloudinaryUrl = (url = "") =>
  typeof url === "string" && url.includes("res.cloudinary.com");

const setCloudinaryVisibility = (visible = true) => {
  const nextVisible = visible !== false;
  const previousVisible = getCloudinaryVisibility();

  localStorage.setItem(
    CLOUDINARY_VISIBILITY_STORAGE_KEY,
    JSON.stringify(nextVisible)
  );

  if (previousVisible !== nextVisible) {
    window.dispatchEvent(
      new CustomEvent("chattu:media-settings", {
        detail: { cloudinaryVisible: nextVisible },
      })
    );
  }
};

const getCloudinaryVisibility = () => {
  const storedValue = localStorage.getItem(CLOUDINARY_VISIBILITY_STORAGE_KEY);
  if (storedValue === null) return true;

  try {
    return JSON.parse(storedValue) !== false;
  } catch {
    return true;
  }
};

const shouldDisplayFileUrl = (url = "") =>
  Boolean(url) && (!isCloudinaryUrl(url) || getCloudinaryVisibility());

const getDisplayFileUrl = (url = "") => (shouldDisplayFileUrl(url) ? url : "");

const fileFormat = (attachment = "") => {
  if (typeof attachment === "object" && attachment.file_type) {
    return attachment.file_type;
  }

  const url = typeof attachment === "string" ? attachment : attachment?.url || "";
  const fileExt = url.split("?")[0].split(".").pop()?.toLowerCase();

  if (fileExt === "mp4" || fileExt === "webm" || fileExt === "ogg")
    return "video";

  if (fileExt === "mp3" || fileExt === "wav") return "audio";
  if (
    fileExt === "png" ||
    fileExt === "jpg" ||
    fileExt === "jpeg" ||
    fileExt === "gif"
  )
    return "image";

  if (fileExt === "pdf") return "pdf";
  if (fileExt === "csv") return "csv";
  if (fileExt === "ods") return "ods";
  if (fileExt === "doc" || fileExt === "docx") return "word";
  if (fileExt === "xls" || fileExt === "xlsx") return "excel";

  return "file";
};

// https://res.cloudinary.com/dj5q966nb/image/upload/dpr_auto/w_200/v1710344436/fafceddc-2845-4ae7-a25a-632f01922b4d.png

// /dpr_auto/w_200
const transformImage = (url = "", width = 100) => {
  const displayUrl = getDisplayFileUrl(url);
  if (!displayUrl) return "";

  if (!displayUrl.includes("res.cloudinary.com") || !displayUrl.includes("upload/")) {
    return displayUrl;
  }

  const newUrl = displayUrl.replace("upload/", `upload/dpr_auto/w_${width}/`);

  return newUrl;
};

const getLast7Days = () => {
  const currentDate = moment();

  const last7Days = [];

  for (let i = 0; i < 7; i++) {
    const dayDate = currentDate.clone().subtract(i, "days");
    const dayName = dayDate.format("dddd");

    last7Days.unshift(dayName);
  }

  return last7Days;
};

const formatRelativeTime = (value, referenceTime = Date.now()) => {
  const sentAt = moment(value);
  const now = moment(referenceTime);

  if (!sentAt.isValid()) return "";

  const elapsedMilliseconds = Math.max(0, now.diff(sentAt));
  const elapsedMinutes = Math.floor(elapsedMilliseconds / 60000);
  const elapsedHours = Math.floor(elapsedMilliseconds / 3600000);
  const elapsedCalendarDays = now
    .clone()
    .startOf("day")
    .diff(sentAt.clone().startOf("day"), "days");

  if (elapsedMinutes < 1) return "Just now";
  if (elapsedMinutes < 60)
    return `${elapsedMinutes} minute${elapsedMinutes === 1 ? "" : "s"} ago`;
  if (elapsedHours < 24)
    return `${elapsedHours} hour${elapsedHours === 1 ? "" : "s"} ago`;
  if (elapsedCalendarDays === 1) return "Yesterday";

  const elapsedDays = Math.max(1, elapsedCalendarDays);
  return `${elapsedDays} day${elapsedDays === 1 ? "" : "s"} ago`;
};

const formatExactDateTime = (value, includeSeconds = false) => {
  const timestamp = moment(value);
  if (!timestamp.isValid()) return "";

  return timestamp.format(
    includeSeconds ? "DD-MMM-YYYY hh:mm:ss A" : "DD-MMM-YYYY hh:mm A"
  );
};

const formatMessageTimestamp = (value, referenceTime = Date.now()) => {
  const relativeTime = formatRelativeTime(value, referenceTime);
  const exactTime = formatExactDateTime(value);

  return relativeTime && exactTime ? `${relativeTime} • ${exactTime}` : "";
};

const formatMessageTimestampTooltip = (value) => {
  const exactTime = formatExactDateTime(value, true);
  return exactTime ? `Sent on: ${exactTime}` : "";
};

const getOrSaveFromStorage = ({ key, value, get }) => {
  if (get)
    return localStorage.getItem(key)
      ? JSON.parse(localStorage.getItem(key))
      : null;
  else localStorage.setItem(key, JSON.stringify(value));
};

export {
  fileFormat,
  formatExactDateTime,
  formatMessageTimestamp,
  formatMessageTimestampTooltip,
  formatRelativeTime,
  getCloudinaryVisibility,
  getDisplayFileUrl,
  getLast7Days,
  getOrSaveFromStorage,
  isCloudinaryUrl,
  setCloudinaryVisibility,
  shouldDisplayFileUrl,
  transformImage,
};
