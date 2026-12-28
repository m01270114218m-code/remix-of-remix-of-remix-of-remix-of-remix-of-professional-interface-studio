/** Number of days the day picker offers for the chosen month ("1".."12") and year. */
export function daysInMonth(year: string, month: string) {
  if (!month) return 31;
  // Day 0 of the next month is the last day of this one; a leap year is assumed until a year is picked.
  return new Date(year ? Number(year) : 2000, Number(month), 0).getDate();
}
