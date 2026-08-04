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
