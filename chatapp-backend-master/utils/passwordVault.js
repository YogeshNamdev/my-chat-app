import crypto from "crypto";

const algorithm = "aes-256-gcm";

const getKey = () =>
  crypto
    .createHash("sha256")
    .update(process.env.PASSWORD_ENCRYPTION_KEY || process.env.JWT_SECRET || "")
    .digest();

const encryptPassword = (plainTextPassword) => {
  if (!plainTextPassword) return "";

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(algorithm, getKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(plainTextPassword, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return [iv, authTag, encrypted].map((part) => part.toString("base64")).join(":");
};

const decryptPassword = (encryptedPassword) => {
  if (!encryptedPassword) return null;

  const [iv, authTag, encrypted] = encryptedPassword
    .split(":")
    .map((part) => Buffer.from(part, "base64"));

  const decipher = crypto.createDecipheriv(algorithm, getKey(), iv);
  decipher.setAuthTag(authTag);

  return Buffer.concat([
    decipher.update(encrypted),
    decipher.final(),
  ]).toString("utf8");
};

export { decryptPassword, encryptPassword };
