import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import authRoutes from "./authRoutes.js";
import adminRoutes from "./adminRoutes.js";
import deviceRoutes from "./deviceRoutes.js";
import subscriptionRoutes from "./subscriptionRoutes.js";
import newsRoutes from "./newsRoutes.js";
import contentRoutes from "./contentRoutes.js";
import { query } from "./db.js";
import { getConfiguredSuperAdminEmails } from "./superAdminConfig.js";
import { ensureNewsSeed } from "./newsSeed.js";
import fs from "fs";
import http from "http";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";

dotenv.config();

console.log("------------------- APP START 33 -------------------");
console.log("ENV PORT:", process.env.PORT || "<default 4000>");
console.log("ENV DB_DISABLED:", process.env.DB_DISABLED || "<not set>");

const app = express();
app.use(cors());
// Новости: image_url может быть data URL после загрузки фото из админки
app.use(express.json({ limit: "6mb" }));
app.use((req, res, next) => {
  const start = Date.now();
  const stamp = new Date().toISOString();
  console.log(`[${stamp}] Incoming request: ${req.method} ${req.url}`);
  res.on("finish", () => {
    const ms = Date.now() - start;
    console.log(
      `[${new Date().toISOString()}] Response: ${req.method} ${req.url} -> ${res.statusCode} (${ms}ms)`
    );
  });
  next();
});
const dbDisabled = (process.env.DB_DISABLED || "").toLowerCase() === "true";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const staticDir = path.join(__dirname, "..", "public");
const uploadsDir = path.join(__dirname, "..", "uploads");
fs.mkdirSync(path.join(uploadsDir, "downloads"), { recursive: true });
app.use("/uploads", express.static(uploadsDir));
app.use(express.static(staticDir));
console.log("Static files dir:", staticDir);
console.log("Uploads dir:", uploadsDir);

app.get("/api/health", (req, res) => {
  res.sendStatus(200);
});

console.log("Health endpoint: /api/health");

function logSelfHealthcheck() {
  try {
    const start = Date.now();
    const req = http.request(
      "http://127.0.0.1:4000/api/health",
      { method: "GET", timeout: 3000 },
      (res) => {
        if (res.statusCode !== 200) {
          const ms = Date.now() - start;
          console.warn(
            `[${new Date().toISOString()}] Self-healthcheck warning: ${res.statusCode} (${ms}ms)`
          );
        }
        res.resume();
      }
    );
    req.on("timeout", () => {
      req.destroy(new Error("Self-healthcheck timeout"));
    });
    req.on("error", (err) => {
      console.log(
        `[${new Date().toISOString()}] Self-healthcheck error: ${err.message}`
      );
    });
    req.end();
  } catch (err) {
    console.log(
      `[${new Date().toISOString()}] Self-healthcheck setup error: ${err.message}`
    );
  }
}

if (dbDisabled) {
  console.warn("DB_DISABLED=true — all /api routes (except /api/health) disabled");
  app.use("/api", (req, res) => {
    return res.status(503).json({ error: "База данных временно отключена" });
  });
}

app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/devices", deviceRoutes);
app.use("/api/subscriptions", subscriptionRoutes);
app.use("/api/news", newsRoutes);
app.use("/api/content", contentRoutes);

// SPA fallback for direct navigation (e.g. /subscription)
app.get("*", (req, res) => {
  res.sendFile(path.join(staticDir, "index.html"));
});

export async function ensureSchema() {
  try {
    const initPath = path.join(__dirname, "..", "sql", "init.sql");
    const sql = fs.readFileSync(initPath, "utf8");
    await query(sql);
    console.log("Database schema ensured");
    await ensureNewsSeed();
  } catch (err) {
    console.error("Failed to ensure schema (DB unavailable):", err.message);
    // Не завершаем процесс — контейнер поднимется, /api/health сработает
    // Добавьте DATABASE_URL и перезапустите
  }
}

async function ensureSuperAdmin(superAdminEmail) {
  const normalizedEmail = String(superAdminEmail || "").trim().toLowerCase();

  if (!normalizedEmail) {
    return;
  }

  try {
    const existing = await query(
      "SELECT id, login, email, role FROM users WHERE email = $1 OR login = $1 LIMIT 1",
      [normalizedEmail]
    );

    if (existing.rowCount > 0) {
      await query(
        `UPDATE users
         SET role = 'super_admin',
             email = COALESCE(email, $2),
             updated_at = NOW()
         WHERE id = $1`,
        [existing.rows[0].id, normalizedEmail]
      );
      console.log(`Super admin ensured for ${normalizedEmail}`);
      return;
    }

    const passwordHash = await bcrypt.hash(crypto.randomBytes(24).toString("hex"), 10);
    await query(
      `INSERT INTO users (login, email, password_hash, role)
       VALUES ($1, $2, $3, 'super_admin')
       ON CONFLICT (login) DO NOTHING`,
      [normalizedEmail, normalizedEmail, passwordHash]
    );
    console.log(`Super admin bootstrapped for ${normalizedEmail}`);
  } catch (err) {
    console.error("Failed to ensure super admin:", err.message);
  }
}

async function ensureSuperAdmins() {
  const superAdminEmails = getConfiguredSuperAdminEmails();

  if (superAdminEmails.length === 0) {
    console.warn("No super admin emails configured. Super admin bootstrap skipped.");
    return;
  }

  for (const email of superAdminEmails) {
    await ensureSuperAdmin(email);
  }
}

const port = Number(process.env.PORT) || 4000;

app.listen(port, "0.0.0.0", () => {
  console.log(`Backend listening on http://0.0.0.0:${port}`);
  setInterval(logSelfHealthcheck, 10000);
});

// Не блокируем запуск сервера, даже если БД временно недоступна
if (!dbDisabled) {
  ensureSchema()
    .then(() => ensureSuperAdmins())
    .catch((err) => {
      console.error("Database bootstrap failed:", err.message);
    });
}

