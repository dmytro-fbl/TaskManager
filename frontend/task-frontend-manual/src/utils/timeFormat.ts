export function roundHours(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function decimalToHoursAndMinutes(decimalHours: number): {
  hours: number;
  minutes: number;
} {
  if (!Number.isFinite(decimalHours) || decimalHours <= 0) {
    return { hours: 0, minutes: 0 };
  }
  const totalMinutes = Math.round(decimalHours * 60);
  return {
    hours: Math.floor(totalMinutes / 60),
    minutes: totalMinutes % 60,
  };
}

export function hoursAndMinutesToDecimal(hours: number, minutes: number): number {
  const safeHours = Number.isFinite(hours) && hours > 0 ? hours : 0;
  const safeMinutes = Number.isFinite(minutes) && minutes > 0 ? minutes : 0;
  return roundHours(safeHours + safeMinutes / 60, 2);
}

export function formatHoursMinutes(decimalHours: number): string {
  if (!Number.isFinite(decimalHours) || decimalHours <= 0) {
    return '0 хв';
  }
  const { hours, minutes } = decimalToHoursAndMinutes(decimalHours);
  if (hours === 0) {
    return `${minutes} хв`;
  }
  if (minutes === 0) {
    return `${hours} год`;
  }
  return `${hours} год ${minutes} хв`;
}
