import { getISOWeek } from 'date-fns';

export function getUtcIsoWeek(date: Date): number {
  // date-fns reads local time; the UTC calendar date as a local date keeps the week independent of the server's time zone.
  return getISOWeek(
    new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}
