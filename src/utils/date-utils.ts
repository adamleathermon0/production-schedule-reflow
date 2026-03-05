/**
 * Date utilities for production schedule reflow.
 * Uses Luxon for timezone-safe date math. All dates are treated as UTC.
 * Handles shift boundaries: work pauses outside shift hours and resumes in the next shift.
 */
import { DateTime } from "luxon";
import type { Shift, MaintenanceWindow } from "../reflow/types";

const UTC = "utc";

/**
 * Parse ISO date string to Luxon DateTime in UTC.
 */
export function parseUTC(iso: string): DateTime {
  return DateTime.fromISO(iso, { zone: UTC });
}

/**
 * Check if a moment (ms) falls within any shift on its weekday.
 * dayOfWeek 0 = Sunday, 1 = Monday, ... 6 = Saturday.
 */
export function isWithinShift(moment: DateTime, shifts: Shift[]): boolean {
  const day = moment.weekday === 7 ? 0 : moment.weekday; // Luxon: 1=Mon..7=Sun → we want 0=Sun
  const hour = moment.hour;
  const minute = moment.minute;
  const totalMinutes = hour * 60 + minute;

  for (const s of shifts) {
    if (s.dayOfWeek !== day) continue;
    const startMins = s.startHour * 60;
    const endMins = s.endHour * 60;
    if (totalMinutes >= startMins && totalMinutes < endMins) return true;
  }
  return false;
}

/**
 * Check if a moment falls inside a maintenance window (blocked).
 */
export function isInMaintenance(
  moment: DateTime,
  windows: MaintenanceWindow[]
): boolean {
  const ms = moment.toMillis();
  for (const w of windows) {
    const start = parseUTC(w.startDate).toMillis();
    const end = parseUTC(w.endDate).toMillis();
    if (ms >= start && ms < end) return true;
  }
  return false;
}

/**
 * Check if a moment is working time: within a shift and not in maintenance.
 */
export function isWorkingTime(
  moment: DateTime,
  shifts: Shift[],
  maintenanceWindows: MaintenanceWindow[]
): boolean {
  return (
    isWithinShift(moment, shifts) &&
    !isInMaintenance(moment, maintenanceWindows)
  );
}

/**
 * Get the next start of working time at or after the given moment.
 * If already in working time, returns the same moment (clamped to minute).
 */
export function nextWorkStart(
  from: DateTime,
  shifts: Shift[],
  maintenanceWindows: MaintenanceWindow[]
): DateTime {
  let cur = from.startOf("minute");
  const maxIterations = 365 * 24 * 60; // safety
  let n = 0;
  while (n++ < maxIterations) {
    if (isWorkingTime(cur, shifts, maintenanceWindows)) return cur;
    // Advance to next minute
    cur = cur.plus({ minutes: 1 });
  }
  throw new Error("nextWorkStart: could not find work start (possible no shifts?)");
}

/**
 * Calculate how many working minutes exist in [start, end) (start inclusive, end exclusive).
 */
export function workingMinutesInInterval(
  start: DateTime,
  end: DateTime,
  shifts: Shift[],
  maintenanceWindows: MaintenanceWindow[]
): number {
  let total = 0;
  let cur = start;
  while (cur < end) {
    if (isWorkingTime(cur, shifts, maintenanceWindows)) total++;
    cur = cur.plus({ minutes: 1 });
  }
  return total;
}

/**
 * Given a start time and a required duration (in working minutes), compute the end time.
 * Work pauses outside shift hours and during maintenance; resumes in the next working minute.
 * Example: 120 min starting Mon 4PM with shift ending 5PM (Mon–Fri 8–17) →
 *   60 min Mon (4–5PM), pause, resume Tue 8AM → done at Tue 9AM.
 */
export function calculateEndDateWithShifts(
  startDate: DateTime,
  durationMinutes: number,
  shifts: Shift[],
  maintenanceWindows: MaintenanceWindow[]
): DateTime {
  if (durationMinutes <= 0) return startDate;

  let remaining = durationMinutes;
  let cur = nextWorkStart(startDate, shifts, maintenanceWindows);

  const maxIterations = durationMinutes + 365 * 24 * 60;
  let n = 0;
  while (remaining > 0 && n++ < maxIterations) {
    if (isWorkingTime(cur, shifts, maintenanceWindows)) {
      remaining--;
    }
    cur = cur.plus({ minutes: 1 });
  }

  if (remaining > 0) {
    throw new Error(
      "calculateEndDateWithShifts: could not fit duration in available working time"
    );
  }
  return cur; // first minute after last working minute = end
}

/**
 * Format DateTime to ISO string for output.
 */
export function toISO(dt: DateTime): string {
  return dt.toISO() ?? dt.toUTC().toISO() ?? "";
}
