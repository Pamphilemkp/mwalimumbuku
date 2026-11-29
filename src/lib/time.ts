/** Whole years between a date of birth and now. Null when the date is missing or invalid. */
export function ageInYears(dob: string, now: number = Date.now()): number | null {
  if (!dob) return null;
  const born = new Date(dob).getTime();
  if (Number.isNaN(born)) return null;
  return Math.floor((now - born) / (365.25 * 24 * 3600 * 1000));
}

export function isInFuture(iso: string, now: number = Date.now()): boolean {
  return new Date(iso).getTime() > now;
}
