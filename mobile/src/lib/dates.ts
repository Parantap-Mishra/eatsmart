/** Dates in Champaign time. Pure, so they're unit-tested. */

export const CAMPUS_TZ = 'America/Chicago';

/** "2026-11-30" for the given instant, in Champaign. */
export function campusDate(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: CAMPUS_TZ }).format(now);
}

/** Minutes since midnight in Champaign (e.g. 7:30 AM -> 450). */
export function campusMinutes(now: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: CAMPUS_TZ, hour: 'numeric', minute: 'numeric', hourCycle: 'h23',
  }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return get('hour') * 60 + get('minute');
}

/** "2026-11-30" + 1 -> "2026-12-01". */
export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** "16:30:00" or "16:30" -> 990. */
export function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + (m || 0);
}

/** "16:30:00" -> "4:30 PM". */
export function formatTime(time: string): string {
  const mins = timeToMinutes(time);
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}
