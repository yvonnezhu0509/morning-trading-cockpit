export const PACIFIC_TIME_ZONE = "America/Los_Angeles";

export function getPacificDate(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: PACIFIC_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));

  return `${values.year}-${values.month}-${values.day}`;
}

export function shiftCalendarDate(date: string, days: number): string {
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error("Invalid calendar date");
  }
  parsed.setUTCDate(parsed.getUTCDate() + days);
  return parsed.toISOString().slice(0, 10);
}

export function getPacificNewsWindow(date = new Date()): { from: string; to: string } {
  const to = getPacificDate(date);
  return { from: shiftCalendarDate(to, -3), to };
}

export function getRecentNewsCutoff(date = new Date()): string {
  return new Date(date.getTime() - 72 * 60 * 60 * 1000).toISOString();
}

function getPacificOffsetMilliseconds(instant: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: PACIFIC_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const representedAsUtc = Date.UTC(
    Number(values.year),
    Number(values.month) - 1,
    Number(values.day),
    Number(values.hour),
    Number(values.minute),
    Number(values.second),
  );
  return representedAsUtc - instant.getTime();
}

export function getPacificDateTimeUtc(
  date: string,
  hour = 0,
  minute = 0,
): string {
  const [year, month, day] = date.split("-").map(Number);
  if (
    !year ||
    !month ||
    !day ||
    !Number.isInteger(hour) ||
    hour < 0 ||
    hour > 23 ||
    !Number.isInteger(minute) ||
    minute < 0 ||
    minute > 59
  ) throw new Error("Invalid Pacific date time");
  const localDateTime = Date.UTC(year, month - 1, day, hour, minute);
  let estimate = new Date(localDateTime);
  for (let iteration = 0; iteration < 2; iteration += 1) {
    estimate = new Date(localDateTime - getPacificOffsetMilliseconds(estimate));
  }
  return estimate.toISOString();
}

export function getPacificDateUtcRange(date = getPacificDate()): {
  start: string;
  endExclusive: string;
} {
  return {
    start: getPacificDateTimeUtc(date),
    endExclusive: getPacificDateTimeUtc(shiftCalendarDate(date, 1)),
  };
}
