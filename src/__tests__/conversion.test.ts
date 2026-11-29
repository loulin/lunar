import { describe, expect, it } from 'vitest';
import { toGregorian, toLunar } from '../conversion';
import { formatLunar } from '../format';
import { MAX_SUPPORTED_YEAR, MIN_SUPPORTED_YEAR } from '../types';
import { createLunarDate } from '../lunar-date';
import { InvalidGregorianDateError, InvalidLunarDateError } from '../errors';
import { getYearInfo, getYearStartTimestamp } from '../data/year-info';

const NON_LEAP_YEAR = (() => {
  for (let year = MIN_SUPPORTED_YEAR; year <= MAX_SUPPORTED_YEAR; year += 1) {
    if (!getYearInfo(year).hasLeapMonth) {
      return year;
    }
  }

  throw new Error('缺少非闰年数据');
})();

const isoDate = (input: string) => new Date(`${input}T00:00:00.000Z`);

const formatInTimeZone = (date: Date, timeZone: string) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  }).format(date);

describe('toLunar', () => {
  it('转换 README 示例日期', () => {
    const result = toLunar(isoDate('2014-10-24'));

    expect(result.lunar.year).toBe(2014);
    expect(result.lunar.month).toBe(9);
    expect(result.lunar.day).toBe(1);
    expect(result.lunar.isLeapMonth).toBe(true);
    expect(result.metadata.timezone).toBe('Asia/Shanghai');
  });

  it('覆盖边界日期（含农历 1890 年正月初一与 2100 年腊月廿九）', () => {
    const baseInfo = getYearInfo(MIN_SUPPORTED_YEAR);
    const earliest = toLunar(new Date(getYearStartTimestamp(baseInfo)), { timezone: 'UTC' });
    expect(earliest.lunar.year).toBe(1890);
    expect(earliest.lunar.month).toBe(1);
    expect(earliest.lunar.day).toBe(1);

    const end2100 = toLunar(isoDate('2100-12-31'), { timezone: 'UTC' });
    expect(end2100.lunar.year).toBe(2100);
    expect(end2100.lunar.month).toBe(12);
    expect(end2100.lunar.day).toBe(1);

    const jan1_2101 = toLunar(isoDate('2101-01-01'), { timezone: 'UTC' });
    expect(jan1_2101.lunar).toMatchObject({ year: 2100, month: 12, day: 2, isLeapMonth: false });

    const latest = toLunar(isoDate('2101-01-28'), { timezone: 'UTC' });
    expect(latest.lunar).toMatchObject({ year: 2100, month: 12, day: 29, isLeapMonth: false });
  });

  it('超出支持范围会报错', () => {
    expect(() => toLunar(isoDate('1889-12-31'), { timezone: 'UTC' })).toThrow(
      InvalidGregorianDateError
    );
    expect(() => toLunar(isoDate('1890-01-20'), { timezone: 'UTC' })).toThrow(
      InvalidGregorianDateError
    );
    expect(() => toLunar(isoDate('2101-01-29'), { timezone: 'UTC' })).toThrow(
      InvalidGregorianDateError
    );
  });

  it('对象字段输入在负偏移时区下按当地日历日期解释，不产生日期偏移', () => {
    const la = toLunar({ year: 2024, month: 2, day: 10 }, { timezone: 'America/Los_Angeles' });
    expect(la.lunar).toMatchObject({ year: 2024, month: 1, day: 1, isLeapMonth: false });
    expect(la.source.toISOString()).toBe('2024-02-10T08:00:00.000Z');

    const ny = toLunar({ year: 2024, month: 2, day: 10 }, { timezone: 'America/New_York' });
    expect(ny.lunar).toMatchObject({ year: 2024, month: 1, day: 1, isLeapMonth: false });
    expect(ny.source.toISOString()).toBe('2024-02-10T05:00:00.000Z');
  });
});

describe('toGregorian', () => {
  it('转换 README 示例日期并对齐至目标时区当地零点', () => {
    const shanghai = toGregorian(createLunarDate({ year: 2014, month: 9, day: 1, isLeapMonth: true }));
    expect(shanghai.date.toISOString()).toBe('2014-10-23T16:00:00.000Z');
    expect(formatInTimeZone(shanghai.date, 'Asia/Shanghai')).toBe('2014-10-24, 00:00:00');

    const utc = toGregorian(
      createLunarDate({ year: 2014, month: 9, day: 1, isLeapMonth: true }),
      { timezone: 'UTC' }
    );
    expect(utc.date.toISOString()).toBe('2014-10-24T00:00:00.000Z');
  });

  it('各时区（含负偏移、半小时偏移与夏令时零点前跳）均准确对齐当天起点', () => {
    const la = toGregorian({ year: 2024, month: 1, day: 1 }, { timezone: 'America/Los_Angeles' });
    expect(la.date.toISOString()).toBe('2024-02-10T08:00:00.000Z');
    expect(formatInTimeZone(la.date, 'America/Los_Angeles')).toBe('2024-02-10, 00:00:00');

    const kolkata = toGregorian({ year: 2024, month: 1, day: 1 }, { timezone: 'Asia/Kolkata' });
    expect(kolkata.date.toISOString()).toBe('2024-02-09T18:30:00.000Z');
    expect(formatInTimeZone(kolkata.date, 'Asia/Kolkata')).toBe('2024-02-10, 00:00:00');

    const kiritimati = toGregorian({ year: 2024, month: 1, day: 1 }, { timezone: 'Pacific/Kiritimati' });
    expect(kiritimati.date.toISOString()).toBe('2024-02-09T10:00:00.000Z');
    expect(formatInTimeZone(kiritimati.date, 'Pacific/Kiritimati')).toBe('2024-02-10, 00:00:00');

    // America/Havana 在 2024-03-10 00:00 直接前跳至 01:00（无当地零点）
    const havana = toGregorian({ year: 2024, month: 2, day: 1 }, { timezone: 'America/Havana' });
    expect(formatInTimeZone(havana.date, 'America/Havana')).toBe('2024-03-10, 01:00:00');
    expect(toLunar(havana.date, { timezone: 'America/Havana' }).lunar).toMatchObject({
      year: 2024,
      month: 2,
      day: 1,
      isLeapMonth: false
    });
  });

  it('闰月校验', () => {
    expect(() =>
      toGregorian(createLunarDate({ year: NON_LEAP_YEAR, month: 1, day: 1, isLeapMonth: true }))
    ).toThrow(InvalidLunarDateError);
  });
});

describe('往返一致性', () => {
  const cases = [
    '1890-01-21',
    '1890-01-31',
    '1900-01-30',
    '1949-10-01',
    '2000-02-05',
    '2014-10-24',
    '2100-12-31',
    '2101-01-01',
    '2101-01-28'
  ];

  for (const iso of cases) {
    it(`公农历互转一致（UTC）：${iso}`, () => {
      const solar = isoDate(iso);
      const lunarResult = toLunar(solar, { timezone: 'UTC' });
      const gregorian = toGregorian(lunarResult.lunar, { timezone: 'UTC' });

      expect(gregorian.date.toISOString()).toBe(solar.toISOString());
    });
  }

  it('支持自定义时区进行互转', () => {
    for (const timezone of ['Asia/Shanghai', 'America/Los_Angeles', 'America/New_York', 'Pacific/Auckland']) {
      const lunarResult = toLunar({ year: 2014, month: 10, day: 24 }, { timezone });
      const gregorian = toGregorian(lunarResult.lunar, { timezone });
      const roundTrip = toLunar(gregorian.date, { timezone });

      expect(gregorian.date.toISOString()).toBe(lunarResult.source.toISOString());
      expect(roundTrip.lunar).toMatchObject(lunarResult.lunar);
    }
  });
});

describe('2089 年八月与 2097 年七月大小月修正（Issue #26）', () => {
  it('2089 年七月为小月（29天）、八月为大月（30天）', () => {
    expect(toLunar({ year: 2089, month: 9, day: 3 }).lunar).toMatchObject({
      year: 2089,
      month: 7,
      day: 29,
      isLeapMonth: false
    });

    const aug1 = toLunar({ year: 2089, month: 9, day: 4 }).lunar;
    expect(aug1).toMatchObject({ year: 2089, month: 8, day: 1, isLeapMonth: false });
    expect(formatLunar(aug1)).toBe('农历己酉年八月初一');

    const aug15 = toLunar({ year: 2089, month: 9, day: 18 }).lunar;
    expect(aug15).toMatchObject({ year: 2089, month: 8, day: 15, isLeapMonth: false });
    expect(formatLunar(aug15)).toBe('农历己酉年八月十五');

    expect(
      toGregorian({ year: 2089, month: 8, day: 30 }, { timezone: 'UTC' }).date.toISOString()
    ).toBe('2089-10-03T00:00:00.000Z');
    expect(
      formatInTimeZone(toGregorian({ year: 2089, month: 8, day: 30 }).date, 'Asia/Shanghai')
    ).toBe('2089-10-03, 00:00:00');
    expect(() => toGregorian({ year: 2089, month: 7, day: 30 })).toThrow(InvalidLunarDateError);
  });

  it('2097 年六月为小月（29天）、七月为大月（30天）', () => {
    expect(toLunar({ year: 2097, month: 8, day: 6 }).lunar).toMatchObject({
      year: 2097,
      month: 6,
      day: 29,
      isLeapMonth: false
    });

    const jul1 = toLunar({ year: 2097, month: 8, day: 7 }).lunar;
    expect(jul1).toMatchObject({ year: 2097, month: 7, day: 1, isLeapMonth: false });
    expect(formatLunar(jul1)).toBe('农历丁巳年七月初一');

    expect(
      toGregorian({ year: 2097, month: 7, day: 30 }, { timezone: 'UTC' }).date.toISOString()
    ).toBe('2097-09-05T00:00:00.000Z');
    expect(
      formatInTimeZone(toGregorian({ year: 2097, month: 7, day: 30 }).date, 'Asia/Shanghai')
    ).toBe('2097-09-05, 00:00:00');
    expect(() => toGregorian({ year: 2097, month: 6, day: 30 })).toThrow(InvalidLunarDateError);
  });
});
