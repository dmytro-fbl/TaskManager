import { describe, expect, it } from 'vitest';
import {
  decimalToHoursAndMinutes,
  formatHoursMinutes,
  hoursAndMinutesToDecimal,
  roundHours,
} from './timeFormat';

describe('timeFormat utilities', () => {
  it('rounds hours accurately to specified decimals', () => {
    expect(roundHours(1.005)).toBe(1.01);
    expect(roundHours(2.3456, 2)).toBe(2.35);
    expect(roundHours(3.14159, 3)).toBe(3.142);
  });

  it('converts decimal hours into whole hours and minutes', () => {
    expect(decimalToHoursAndMinutes(1.5)).toEqual({ hours: 1, minutes: 30 });
    expect(decimalToHoursAndMinutes(2)).toEqual({ hours: 2, minutes: 0 });
    expect(decimalToHoursAndMinutes(0)).toEqual({ hours: 0, minutes: 0 });
    expect(decimalToHoursAndMinutes(-3)).toEqual({ hours: 0, minutes: 0 });
    expect(decimalToHoursAndMinutes(Number.NaN)).toEqual({ hours: 0, minutes: 0 });
  });

  it('converts hours and minutes into rounded decimal hours', () => {
    expect(hoursAndMinutesToDecimal(1, 30)).toBe(1.5);
    expect(hoursAndMinutesToDecimal(0, 15)).toBe(0.25);
    expect(hoursAndMinutesToDecimal(-2, 45)).toBe(0.75);
    expect(hoursAndMinutesToDecimal(2, Number.NaN)).toBe(2);
  });

  it('formats decimal hours in Ukrainian units', () => {
    expect(formatHoursMinutes(0)).toBe('0 хв');
    expect(formatHoursMinutes(-1)).toBe('0 хв');
    expect(formatHoursMinutes(0.5)).toBe('30 хв');
    expect(formatHoursMinutes(3)).toBe('3 год');
    expect(formatHoursMinutes(2.25)).toBe('2 год 15 хв');
  });
});
