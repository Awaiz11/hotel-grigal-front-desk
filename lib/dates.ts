import type { Day } from "./types";

const MS_PER_DAY = 86_400_000;

const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function dayOf(year: number, month: number, date: number): Day {
  return Math.floor(Date.UTC(year, month, date) / MS_PER_DAY);
}

/** Today on the clock of the person looking at the screen. */
export function currentDay(): Day {
  const now = new Date();
  return dayOf(now.getFullYear(), now.getMonth(), now.getDate());
}

export function partsOf(day: Day) {
  const date = new Date(day * MS_PER_DAY);
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth(),
    date: date.getUTCDate(),
    weekday: date.getUTCDay(),
  };
}

export const weekdayName = (day: Day) => WEEKDAYS[partsOf(day).weekday];
export const monthName = (day: Day) => MONTHS[partsOf(day).month];

/** "26 Dec" */
export function shortDate(day: Day) {
  return `${partsOf(day).date} ${monthName(day).slice(0, 3)}`;
}

/** "Sat 26 Dec" */
export function weekdayDate(day: Day) {
  return `${weekdayName(day).slice(0, 3)} ${shortDate(day)}`;
}

/** "Saturday 26 December" */
export function longDate(day: Day) {
  return `${weekdayName(day)} ${partsOf(day).date} ${monthName(day)}`;
}

/** "26 to 29 December" or "30 December to 2 January" */
export function dateRange(start: Day, end: Day) {
  const sameMonth = monthName(start) === monthName(end);
  const from = sameMonth
    ? `${partsOf(start).date}`
    : `${partsOf(start).date} ${monthName(start)}`;
  return `${from} to ${partsOf(end).date} ${monthName(end)}`;
}

/** "26–29 Dec", for tight places such as table cells. */
export function tightRange(start: Day, end: Day) {
  const sameMonth = monthName(start) === monthName(end);
  return sameMonth
    ? `${partsOf(start).date}–${shortDate(end)}`
    : `${shortDate(start)} – ${shortDate(end)}`;
}

/** "today", "tomorrow", "yesterday", or "Sat 26 Dec" */
export function relativeDay(day: Day, today: Day) {
  if (day === today) return "today";
  if (day === today + 1) return "tomorrow";
  if (day === today - 1) return "yesterday";
  return weekdayDate(day);
}

export const isWeekend = (day: Day) => {
  const { weekday } = partsOf(day);
  return weekday === 0 || weekday === 6;
};

/** The six Monday-first weeks a month grid shows. */
export function monthGrid(year: number, month: number): Day[] {
  const first = dayOf(year, month, 1);
  const lead = (partsOf(first).weekday + 6) % 7;
  return Array.from({ length: 42 }, (_, i) => first - lead + i);
}
