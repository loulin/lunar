import {
  EARTHLY_BRANCHES,
  HEAVENLY_STEMS,
  LUNAR_DAY_NAMES,
  LUNAR_MONTH_NAMES,
  ZODIAC_ANIMALS
} from './data/lunar-data';
import { createLunarDate } from './lunar-date';
import type {
  FormatLunarOptions,
  FormatLunarPart,
  FormatLunarStyle,
  LunarDate,
  LunarDateInput
} from './types';

const SHORT_MONTH_NAMES: readonly string[] = Object.freeze(
  LUNAR_MONTH_NAMES.map((name) => name.replace(/月$/, ''))
);

const MONTH_NAMES: Record<FormatLunarStyle, readonly string[]> = {
  long: LUNAR_MONTH_NAMES,
  short: SHORT_MONTH_NAMES
};

const DEFAULT_PREFIX = '农历';
const DEFAULT_LEAP_MARKER = '闰';
const DEFAULT_STYLE: FormatLunarStyle = 'long';
const DEFAULT_LOCALE = 'zh-CN';

interface NormalizedFormatOptions {
  prefixText?: string;
  includeStemBranch: boolean;
  includeZodiac: boolean;
  leapMarker: string;
  style: FormatLunarStyle;
  locale: string;
}

export function formatLunar(
  input: LunarDateInput | LunarDate,
  options: FormatLunarOptions = {}
): string {
  return formatLunarParts(input, options).map((part) => part.value).join('');
}

export function formatLunarParts(
  input: LunarDateInput | LunarDate,
  options: FormatLunarOptions = {}
): FormatLunarPart[] {
  const lunar = createLunarDate(input);
  const normalized = normalizeOptions(options);
  const parts: FormatLunarPart[] = [];

  if (normalized.locale !== DEFAULT_LOCALE) {
    // 当前仅支持 zh-CN，其它 locale 暂时复用中文文案
  }

  if (normalized.prefixText) {
    parts.push({ type: 'prefix', value: normalized.prefixText });
  }

  if (normalized.includeStemBranch) {
    parts.push({ type: 'yearStem', value: getStem(lunar.year) });
    parts.push({ type: 'yearBranch', value: getBranch(lunar.year) });
  } else {
    parts.push({ type: 'yearNumber', value: String(lunar.year) });
  }

  parts.push({ type: 'literal', value: '年' });

  if (normalized.includeZodiac) {
    parts.push({ type: 'literal', value: '（' });
    parts.push({ type: 'yearZodiac', value: getZodiac(lunar.year) });
    parts.push({ type: 'literal', value: '）' });
  }

  const monthText = formatMonth(lunar, normalized);
  parts.push({ type: 'month', value: monthText });

  const dayText = formatDay(lunar);
  parts.push({ type: 'day', value: dayText });

  return parts;
}

function normalizeOptions(options: FormatLunarOptions): NormalizedFormatOptions {
  let prefixText: string | undefined;
  if (options.prefix === undefined || options.prefix === true) {
    prefixText = DEFAULT_PREFIX;
  } else if (options.prefix && typeof options.prefix === 'string') {
    prefixText = options.prefix;
  }

  const stemBranch = options.stemBranch ?? true;
  const includeStemBranch =
    stemBranch === true || stemBranch === 'year' || stemBranch === 'all';

  const includeZodiac = options.zodiac ?? false;
  const leapMarker =
    options.leapMarker ?? DEFAULT_LEAP_MARKER;
  const style: FormatLunarStyle =
    options.style === 'short' || options.style === 'long' ? options.style : DEFAULT_STYLE;
  const locale = options.locale ?? DEFAULT_LOCALE;

  return {
    prefixText,
    includeStemBranch,
    includeZodiac,
    leapMarker,
    style,
    locale
  };
}

function getStem(year: number): string {
  const index = mod(year - 4, HEAVENLY_STEMS.length);
  return HEAVENLY_STEMS[index];
}

function getBranch(year: number): string {
  const index = mod(year - 4, EARTHLY_BRANCHES.length);
  return EARTHLY_BRANCHES[index];
}

function getZodiac(year: number): string {
  const index = mod(year - 4, ZODIAC_ANIMALS.length);
  return ZODIAC_ANIMALS[index];
}

function formatMonth(lunar: LunarDate, options: NormalizedFormatOptions): string {
  const monthNames = MONTH_NAMES[options.style];
  const base = monthNames[lunar.month - 1];
  return `${lunar.isLeapMonth ? options.leapMarker : ''}${base}`;
}

function formatDay(lunar: LunarDate): string {
  return LUNAR_DAY_NAMES[lunar.day];
}

function mod(n: number, base: number): number {
  return ((n % base) + base) % base;
}
