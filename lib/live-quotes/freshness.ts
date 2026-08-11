import {
  CLOSED_MARKET_STALE_AFTER_MS,
  OPEN_MARKET_STALE_AFTER_MS,
} from "./constants.ts";

const NEW_YORK_PARTS = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  weekday: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

type NewYorkParts = {
  year: number;
  month: number;
  day: number;
  weekday: string;
  hour: number;
  minute: number;
};

function newYorkParts(now: Date): NewYorkParts {
  const parts = Object.fromEntries(
    NEW_YORK_PARTS.formatToParts(now).map((part) => [part.type, part.value]),
  );
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    weekday: parts.weekday,
    hour: Number(parts.hour),
    minute: Number(parts.minute),
  };
}

function dateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function utcDateKey(date: Date): string {
  return dateKey(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

function observedFixedHoliday(year: number, monthIndex: number, day: number): string {
  const date = new Date(Date.UTC(year, monthIndex, day));
  if (date.getUTCDay() === 6) date.setUTCDate(date.getUTCDate() - 1);
  if (date.getUTCDay() === 0) date.setUTCDate(date.getUTCDate() + 1);
  return utcDateKey(date);
}

function nthWeekday(year: number, monthIndex: number, weekday: number, nth: number): string {
  const date = new Date(Date.UTC(year, monthIndex, 1));
  date.setUTCDate(1 + ((weekday - date.getUTCDay() + 7) % 7) + (nth - 1) * 7);
  return utcDateKey(date);
}

function lastWeekday(year: number, monthIndex: number, weekday: number): string {
  const date = new Date(Date.UTC(year, monthIndex + 1, 0));
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() - weekday + 7) % 7));
  return utcDateKey(date);
}

function goodFriday(year: number): string {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  const date = new Date(Date.UTC(year, month - 1, day - 2));
  return utcDateKey(date);
}

function isUsMarketHoliday(parts: NewYorkParts): boolean {
  const key = dateKey(parts.year, parts.month, parts.day);
  const holidays = new Set<string>();
  for (const year of [parts.year - 1, parts.year, parts.year + 1]) {
    holidays.add(observedFixedHoliday(year, 0, 1));
    holidays.add(nthWeekday(year, 0, 1, 3));
    holidays.add(nthWeekday(year, 1, 1, 3));
    holidays.add(goodFriday(year));
    holidays.add(lastWeekday(year, 4, 1));
    holidays.add(observedFixedHoliday(year, 5, 19));
    holidays.add(observedFixedHoliday(year, 6, 4));
    holidays.add(nthWeekday(year, 8, 1, 1));
    holidays.add(nthWeekday(year, 10, 4, 4));
    holidays.add(observedFixedHoliday(year, 11, 25));
  }
  return holidays.has(key);
}

function isCommonEarlyClose(parts: NewYorkParts): boolean {
  const key = dateKey(parts.year, parts.month, parts.day);
  const thanksgiving = nthWeekday(parts.year, 10, 4, 4);
  const thanksgivingDate = new Date(`${thanksgiving}T00:00:00.000Z`);
  thanksgivingDate.setUTCDate(thanksgivingDate.getUTCDate() + 1);
  return key === utcDateKey(thanksgivingDate) ||
    (parts.month === 7 && parts.day === 3) ||
    (parts.month === 12 && parts.day === 24);
}

export function isUsRegularMarketSession(now: Date): boolean {
  const parts = newYorkParts(now);
  if (parts.weekday === "Sat" || parts.weekday === "Sun" || isUsMarketHoliday(parts)) return false;
  const minutes = parts.hour * 60 + parts.minute;
  const closeMinutes = isCommonEarlyClose(parts) ? 13 * 60 : 16 * 60;
  return minutes >= 9 * 60 + 30 && minutes < closeMinutes;
}

export function isLiveQuoteStale(
  providerTimestamp: string | null,
  now = new Date(),
): boolean {
  if (!providerTimestamp) return false;
  const timestamp = Date.parse(providerTimestamp);
  if (Number.isNaN(timestamp)) return true;
  const age = Math.max(0, now.getTime() - timestamp);
  return age > (
    isUsRegularMarketSession(now)
      ? OPEN_MARKET_STALE_AFTER_MS
      : CLOSED_MARKET_STALE_AFTER_MS
  );
}
