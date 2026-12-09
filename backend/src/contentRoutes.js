import express from "express";
import { query } from "./db.js";
import { getDefaultPageContent } from "./contentDefaults.js";

const router = express.Router();
const ALLOWED_PAGES = new Set([
  "contacts",
  "subscription",
  "download",
  "subscription_durations",
]);

async function loadPageContent(pageKey) {
  const result = await query(
    `SELECT page_key, content, updated_at
     FROM site_pages
     WHERE page_key = $1`,
    [pageKey]
  );

  if (result.rowCount > 0) {
    return {
      pageKey,
      content: result.rows[0].content || getDefaultPageContent(pageKey),
      updatedAt: result.rows[0].updated_at || null,
      source: "db",
    };
  }

  return {
    pageKey,
    content: getDefaultPageContent(pageKey),
    updatedAt: null,
    source: "default",
  };
}

router.get("/:pageKey", async (req, res) => {
  const pageKey = String(req.params.pageKey || "").trim();
  if (!ALLOWED_PAGES.has(pageKey)) {
    return res.status(404).json({ error: "Страница не найдена" });
  }

  try {
    const payload = await loadPageContent(pageKey);
    return res.json(payload);
  } catch (err) {
    console.error(`GET /api/content/${pageKey} error:`, err);
    return res.json({
      pageKey,
      content: getDefaultPageContent(pageKey),
      updatedAt: null,
      source: "default",
    });
  }
});

export { ALLOWED_PAGES, loadPageContent };
export default router;
