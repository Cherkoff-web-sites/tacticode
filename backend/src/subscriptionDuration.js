import { loadPageContent } from "./contentRoutes.js";
import { getDefaultPageContent } from "./contentDefaults.js";

const SUPER_ADMIN_ROLE = "super_admin";

const MINUTE_MS = 60 * 1000;
const MOSCOW_OFFSET = "+03:00";

function toPositiveInt(value, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.floor(n);
}

function getMoscowYmd(date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Moscow",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type) => Number(parts.find((part) => part.type === type)?.value || 0);
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
  };
}

function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function moscowMidnightUtc(year, month, day) {
  const iso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}T00:00:00${MOSCOW_OFFSET}`;
  return new Date(iso);
}

/**
 * Календарный срок: купили 26.11 → действует до 26.12 включительно,
 * с 27.12 уже не действует. Аналогично для года.
 * expiresAt = 00:00 МСК следующего дня после включительной даты окончания.
 */
export function computeCalendarExpiresAt(startDate, plan) {
  const start = startDate instanceof Date ? startDate : new Date(startDate);
  const { year, month, day } = getMoscowYmd(start);

  let endYear = year;
  let endMonth = month;
  let endDay = day;

  if (plan === "year") {
    endYear += 1;
  } else {
    endMonth += 1;
    if (endMonth > 12) {
      endMonth = 1;
      endYear += 1;
    }
  }

  endDay = Math.min(endDay, daysInMonth(endYear, endMonth));

  let expireYear = endYear;
  let expireMonth = endMonth;
  let expireDay = endDay + 1;
  const dim = daysInMonth(expireYear, expireMonth);
  if (expireDay > dim) {
    expireDay = 1;
    expireMonth += 1;
    if (expireMonth > 12) {
      expireMonth = 1;
      expireYear += 1;
    }
  }

  return moscowMidnightUtc(expireYear, expireMonth, expireDay);
}

export function normalizeSubscriptionDurations(content) {
  const defaults = getDefaultPageContent("subscription_durations");
  const src = content && typeof content === "object" ? content : {};

  const pickPlan = (plan) => {
    const raw = src[plan] || {};
    const legacyValue = Number(raw.value);
    const legacyUnit = String(raw.unit || "").toLowerCase();
    const legacyMinutes =
      legacyUnit === "minutes" && Number.isFinite(legacyValue) && legacyValue > 0
        ? Math.floor(legacyValue)
        : legacyUnit === "days" && Number.isFinite(legacyValue) && legacyValue > 0
          ? Math.floor(legacyValue) * 24 * 60
          : null;

    return {
      enabled: raw.enabled === undefined ? defaults[plan].enabled : Boolean(raw.enabled),
      demoMinutes: toPositiveInt(
        raw.demoMinutes ?? legacyMinutes,
        defaults[plan].demoMinutes
      ),
    };
  };

  return {
    demoEnabled: src.demoEnabled === undefined ? defaults.demoEnabled : Boolean(src.demoEnabled),
    month: pickPlan("month"),
    year: pickPlan("year"),
  };
}

export async function getSubscriptionDurationSettings() {
  try {
    const payload = await loadPageContent("subscription_durations");
    return normalizeSubscriptionDurations(payload?.content);
  } catch (err) {
    console.error("getSubscriptionDurationSettings error:", err);
    return normalizeSubscriptionDurations(null);
  }
}

export function isPlanEnabled(settings, plan) {
  const key = plan === "year" ? "year" : "month";
  return Boolean(settings?.[key]?.enabled);
}

/**
 * Для обычных пользователей — календарный месяц/год.
 * Для супер-админа при включённом demoEnabled — личные демо-минуты.
 */
export function computeExpiresAtForUser({ plan, user, settings, now = new Date() }) {
  const key = plan === "year" ? "year" : "month";
  const useDemo =
    user?.role === SUPER_ADMIN_ROLE && Boolean(settings?.demoEnabled);

  if (useDemo) {
    const minutes = toPositiveInt(settings?.[key]?.demoMinutes, key === "year" ? 60 : 7);
    return new Date(now.getTime() + minutes * MINUTE_MS);
  }

  return computeCalendarExpiresAt(now, key);
}
