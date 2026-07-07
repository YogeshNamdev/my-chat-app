import dotenv from "dotenv";

dotenv.config({
  path: "./.env",
});

const isLocalEnvName = (value = "") =>
  ["DEVELOPMENT", "LOCAL", "TEST"].includes(value.toUpperCase());

const mongoURI = process.env.MONGO_URI;
const port = process.env.PORT || 3001;
const envMode = process.env.NODE_ENV?.trim() || "PRODUCTION";
const mongoDBName =
  process.env.MONGO_DB_NAME?.trim() ||
  (isLocalEnvName(envMode) ? "chattu_local" : "chattu");
const adminSecretKey = process.env.ADMIN_SECRET_KEY || "adsasdsdfsdfsdfd";
const userSocketIDs = new Map();

export { adminSecretKey, envMode, mongoDBName, mongoURI, port, userSocketIDs };
