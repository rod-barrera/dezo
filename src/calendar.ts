const FIRST_DATE = "0000-01-01";
const LAST_DATE = "9999-12-31";

export function civilDateAsUTC(date: string): Date {
  return new Date(`${date}T00:00:00Z`);
}

function dateKey(date: Date): string {
  if (date.getUTCFullYear() < 0) return FIRST_DATE;
  if (date.getUTCFullYear() > 9999) return LAST_DATE;
  return date.toISOString().slice(0, 10);
}

export function shiftCivilDate(date: string, days: number): string {
  const result = civilDateAsUTC(date);
  result.setUTCDate(result.getUTCDate() + days);
  return dateKey(result);
}

export function shiftCivilMonth(date: string, months: number): string {
  const target = civilDateAsUTC(date);
  const day = target.getUTCDate();
  target.setUTCMonth(target.getUTCMonth() + months, 1);
  const monthEnd = new Date(target);
  monthEnd.setUTCMonth(monthEnd.getUTCMonth() + 1, 0);
  target.setUTCDate(Math.min(day, monthEnd.getUTCDate()));
  return dateKey(target);
}

export function mondayOffset(date: string): number {
  return (civilDateAsUTC(date).getUTCDay() + 6) % 7;
}

export function getCivilWeek(date: string): (string | null)[] {
  const day = civilDateAsUTC(date);
  day.setUTCDate(day.getUTCDate() - mondayOffset(date));

  return Array.from({ length: 7 }, () => {
    const year = day.getUTCFullYear();
    const key = year < 0 || year > 9999 ? null : dateKey(day);
    day.setUTCDate(day.getUTCDate() + 1);
    return key;
  });
}

export function getCalendarWeeks(month: string): (string | null)[][] {
  const first = `${month}-01`;
  const end = civilDateAsUTC(first);
  end.setUTCMonth(end.getUTCMonth() + 1, 0);

  const leading = mondayOffset(first);
  const days = end.getUTCDate();
  const weekCount = Math.ceil((leading + days) / 7);
  return Array.from({ length: weekCount }, (_, week) => Array.from({ length: 7 }, (_, weekday) => {
    const day = week * 7 + weekday - leading + 1;
    return day < 1 || day > days ? null : `${month}-${String(day).padStart(2, "0")}`;
  }));
}

export function countLoggingStreak(today: string, loggedDates: ReadonlySet<string>): number {
  let cursor = loggedDates.has(today) ? today : shiftCivilDate(today, -1);
  let count = 0;
  while (loggedDates.has(cursor)) {
    count++;
    if (cursor === FIRST_DATE) break;
    cursor = shiftCivilDate(cursor, -1);
  }
  return count;
}
