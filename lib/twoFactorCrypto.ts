import crypto from "crypto";

const ALGORITHM = "aes-256-gcm";
const ENCRYPTION_KEY = process.env.TWO_FACTOR_ENCRYPTION_KEY || "";

export function encryptSecret(plainText: string): string {
  if (!ENCRYPTION_KEY || ENCRYPTION_KEY.length < 32) {
    throw new Error("TWO_FACTOR_ENCRYPTION_KEY must be at least 32 characters long in .env.local");
  }

  const iv = crypto.randomBytes(12);
  const key = Buffer.from(ENCRYPTION_KEY.slice(0, 32), "utf-8");
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  let encrypted = cipher.update(plainText, "utf8", "hex");
  encrypted += cipher.final("hex");
  const authTag = cipher.getAuthTag().toString("hex");

  return `${iv.toString("hex")}:${authTag}:${encrypted}`;
}

export function decryptSecret(cipherText: string): string {
  if (!cipherText) return "";

  // Fallback agar plain string aa jaye (legacy ya unencrypted)
  if (!cipherText.includes(":")) {
    return cipherText;
  }

  const parts = cipherText.split(":");
  if (parts.length !== 3) {
    throw new Error("Invalid cipher payload format");
  }

  const [ivHex, authTagHex, encrypted] = parts;
  const iv = Buffer.from(ivHex, "hex");
  const authTag = Buffer.from(authTagHex, "hex");
  const key = Buffer.from(ENCRYPTION_KEY.slice(0, 32), "utf-8");

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  let decrypted = decipher.update(encrypted, "hex", "utf8");
  decrypted += decipher.final("utf8");
  return decrypted;
}

// Passwords ke liye same GCM functions use karein
export const encryptPassword = encryptSecret;
export const decryptPassword = decryptSecret;