const DAY_MS = 24 * 60 * 60 * 1000;
const PENDING_KEY = "pendingSubscriptionPurchase";

export function pluralizeRu(value, one, few, many) {
  const abs = Math.abs(Number(value) || 0) % 100;
  const n1 = abs % 10;
  if (abs > 10 && abs < 20) return many;
  if (n1 === 1) return one;
  if (n1 >= 2 && n1 <= 4) return few;
  return many;
}

export function getMoscowYmd(date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Moscow",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date instanceof Date ? date : new Date(date));
  const get = (type) => Number(parts.find((part) => part.type === type)?.value || 0);
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
  };
}

function moscowDayIndex({ year, month, day }) {
  return Math.floor(Date.UTC(year, month - 1, day) / DAY_MS);
}

/** Дата последнего полного активного дня (без времени), МСК. */
export function getLastInclusiveActiveDate(expiresAt) {
  const endMs = new Date(expiresAt).getTime();
  if (!Number.isFinite(endMs)) return null;
  return new Date(endMs - 1);
}

export function formatMoscowDateOnly(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return new Intl.DateTimeFormat("ru-RU", {
    timeZone: "Europe/Moscow",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

/** Сколько календарных дней осталось, включая сегодня и последний активный день. */
export function getRemainingInclusiveDays(expiresAt, now = Date.now()) {
  const lastActive = getLastInclusiveActiveDate(expiresAt);
  if (!lastActive) return 0;
  const today = getMoscowYmd(now);
  const last = getMoscowYmd(lastActive);
  return Math.max(0, moscowDayIndex(last) - moscowDayIndex(today) + 1);
}

export function formatRemainingDetails({ remainingMs, totalMs, expiresAt, now = Date.now() }) {
  if (remainingMs <= 0) return "Подписка истекла";

  // Короткий демо-срок — оставляем таймер, иначе дни по календарю.
  if (totalMs <= DAY_MS) {
    const remainingSeconds = Math.floor(remainingMs / 1000);
    const mm = String(Math.floor(remainingSeconds / 60)).padStart(2, "0");
    const ss = String(remainingSeconds % 60).padStart(2, "0");
    return `Осталось ${mm}:${ss}`;
  }

  const days = getRemainingInclusiveDays(expiresAt, now);
  return `Осталось ${days} ${pluralizeRu(days, "день", "дня", "дней")}`;
}

export function savePendingSubscriptionPurchase(payload) {
  try {
    sessionStorage.setItem(PENDING_KEY, JSON.stringify(payload));
  } catch {
    /* ignore */
  }
}

export function consumePendingSubscriptionPurchase() {
  try {
    const raw = sessionStorage.getItem(PENDING_KEY);
    sessionStorage.removeItem(PENDING_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.id) return null;
    return parsed;
  } catch {
    return null;
  }
}
