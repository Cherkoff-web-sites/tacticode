import fs from "fs";
import path from "path";
import crypto from "crypto";
import multer from "multer";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const uploadsRoot = path.join(__dirname, "..", "uploads");
export const downloadsDir = path.join(uploadsRoot, "downloads");

fs.mkdirSync(downloadsDir, { recursive: true });

function sanitizeFileName(name) {
  return String(name || "file")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/_+/g, "_")
    .slice(0, 120);
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, downloadsDir),
  filename: (_req, file, cb) => {
    const safe = sanitizeFileName(file.originalname);
    const id = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}`;
    cb(null, `${id}-${safe}`);
  },
});

export const downloadUpload = multer({
  storage,
  limits: {
    // Установщики могут быть большими; лимит прокси Timeweb всё равно может быть ниже.
    fileSize: 2 * 1024 * 1024 * 1024,
  },
});

export function toPublicDownloadUrl(storedFileName) {
  return `/uploads/downloads/${storedFileName}`;
}
