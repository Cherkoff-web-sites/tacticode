import { loadPageContent } from "./contentRoutes.js";
import { getDefaultPageContent } from "./contentDefaults.js";

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Текущие тестовые значения из кода — fallback, если настройки битые. */
const FALLBACK_MS = {
  month: 7 * MINUTE_MS,
  year: 60 * MINUTE_MS,
};

function normalizeUnit(unit) {
  return String(unit || "").toLowerCase() === "days" ? "days" : "minutes";
}

export function durationEntryToMs(entry, fallbackMs) {
  const value = Number(entry?.value);
  const unit = normalizeUnit(entry?.unit);
  if (!Number.isFinite(value) || value <= 0) return fallbackMs;
  return unit === "days" ? value * DAY_MS : value * MINUTE_MS;
}

export function normalizeSubscriptionDurations(content) {
  const defaults = getDefaultPageContent("subscription_durations");
  const src = content && typeof content === "object" ? content : {};
  const month = src.month || {};
  const year = src.year || {};

  return {
    month: {
      value: Number(month.value) > 0 ? Number(month.value) : defaults.month.value,
      unit: normalizeUnit(month.unit || defaults.month.unit),
    },
    year: {
      value: Number(year.value) > 0 ? Number(year.value) : defaults.year.value,
      unit: normalizeUnit(year.unit || defaults.year.unit),
    },
  };
}

export async function getPlanDurationMs(plan) {
  const key = plan === "year" ? "year" : "month";
  try {
    const payload = await loadPageContent("subscription_durations");
    const normalized = normalizeSubscriptionDurations(payload?.content);
    return durationEntryToMs(normalized[key], FALLBACK_MS[key]);
  } catch (err) {
    console.error("getPlanDurationMs error:", err);
    return FALLBACK_MS[key];
  }
}
