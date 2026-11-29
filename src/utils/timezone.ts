const dateFormatterCache = new Map<string, Intl.DateTimeFormat>();
const dateTimeFormatterCache = new Map<string, Intl.DateTimeFormat>();

export interface ZonedDateParts {
  year: number;
  month: number;
  day: number;
}

interface ZonedDateTimeParts extends ZonedDateParts {
  hour: number;
  minute: number;
  second: number;
}

const MS_PER_DAY = 86400000;

export function toTimeZoneDate(date: Date, timeZone: string): Date {
  const parts = getZonedDateParts(date, timeZone);
  return partsToUTC(parts);
}

/**
 * 将表示公历年月日（UTC 字段）的日期对齐到目标时区当地零点（00:00:00）。
 * 若当地 00:00:00 因夏令时前跳而不存在，则对齐到当天首个有效时刻。
 */
export function alignDateToTimeZone(date: Date, timeZone: string): Date {
  const targetParts: ZonedDateParts = {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate()
  };

  const utcMidnight = Date.UTC(targetParts.year, targetParts.month - 1, targetParts.day);
  const firstGuess = utcMidnight - getTimeZoneOffsetMs(utcMidnight, timeZone);
  const refined = utcMidnight - getTimeZoneOffsetMs(firstGuess, timeZone);

  const targetDay = dayNumber(targetParts);
  const refinedParts = getZonedDateParts(new Date(refined), timeZone);
  if (dayNumber(refinedParts) === targetDay) {
    return new Date(refined);
  }

  // 当地 00:00:00 落在夏令时前跳空隙中时，firstGuess 即为当天首个有效时刻
  const firstGuessParts = getZonedDateParts(new Date(firstGuess), timeZone);
  if (dayNumber(firstGuessParts) === targetDay) {
    return new Date(firstGuess);
  }

  return new Date(refined);
}

function getTimeZoneOffsetMs(timestamp: number, timeZone: string): number {
  const truncatedMs = Math.floor(timestamp / 1000) * 1000;
  const parts = getZonedDateTimeParts(new Date(truncatedMs), timeZone);
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second
  );
  return asUtc - truncatedMs;
}

function getZonedDateParts(date: Date, timeZone: string): ZonedDateParts {
  const formatter = getDateFormatter(timeZone);
  const parts = formatter.formatToParts(date);
  const year = Number(parts.find((p) => p.type === 'year')?.value ?? NaN);
  const month = Number(parts.find((p) => p.type === 'month')?.value ?? NaN);
  const day = Number(parts.find((p) => p.type === 'day')?.value ?? NaN);

  if (Number.isNaN(year) || Number.isNaN(month) || Number.isNaN(day)) {
    throw new RangeError(`无法解析 ${timeZone} 的日期`);
  }

  return { year, month, day };
}

function getZonedDateTimeParts(date: Date, timeZone: string): ZonedDateTimeParts {
  const formatter = getDateTimeFormatter(timeZone);
  const parts = formatter.formatToParts(date);
  const year = Number(parts.find((p) => p.type === 'year')?.value ?? NaN);
  const month = Number(parts.find((p) => p.type === 'month')?.value ?? NaN);
  const day = Number(parts.find((p) => p.type === 'day')?.value ?? NaN);
  const rawHour = Number(parts.find((p) => p.type === 'hour')?.value ?? NaN);
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? NaN);
  const second = Number(parts.find((p) => p.type === 'second')?.value ?? NaN);

  if (
    Number.isNaN(year) ||
    Number.isNaN(month) ||
    Number.isNaN(day) ||
    Number.isNaN(rawHour) ||
    Number.isNaN(minute) ||
    Number.isNaN(second)
  ) {
    throw new RangeError(`无法解析 ${timeZone} 的日期时间`);
  }

  const hour = rawHour === 24 ? 0 : rawHour;
  return { year, month, day, hour, minute, second };
}

function getDateFormatter(timeZone: string): Intl.DateTimeFormat {
  if (!dateFormatterCache.has(timeZone)) {
    dateFormatterCache.set(
      timeZone,
      new Intl.DateTimeFormat('en-CA', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      })
    );
  }

  return dateFormatterCache.get(timeZone)!;
}

function getDateTimeFormatter(timeZone: string): Intl.DateTimeFormat {
  if (!dateTimeFormatterCache.has(timeZone)) {
    dateTimeFormatterCache.set(
      timeZone,
      new Intl.DateTimeFormat('en-CA', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23'
      })
    );
  }

  return dateTimeFormatterCache.get(timeZone)!;
}

function partsToUTC(parts: ZonedDateParts): Date {
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
}

function dayNumber(parts: ZonedDateParts): number {
  return Date.UTC(parts.year, parts.month - 1, parts.day) / MS_PER_DAY;
}
