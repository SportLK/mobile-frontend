const pad = (value: number) => String(value).padStart(2, '0');

/** "2026-12-31" in the phone's time zone. `toISOString` would give the UTC day. */
export function toDateInput(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** "2026-12-31 18:30" in the phone's time zone. */
export function toDateTimeInput(date: Date): string {
  return `${toDateInput(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Reads "YYYY-MM-DD HH:mm" as local time. Returns null for anything that is not a real date. */
export function parseDateTimeInput(text: string): Date | null {
  const parts = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})$/.exec(text.trim());
  if (!parts) return null;
  const [year, month, day, hours, minutes] = parts.slice(1).map(Number);
  const date = new Date(year, month - 1, day, hours, minutes);
  const isReal =
    date.getMonth() === month - 1 && date.getDate() === day && date.getHours() === hours && date.getMinutes() === minutes;
  return isReal ? date : null;
}

export function isDateInput(text: string): boolean {
  return parseDateTimeInput(`${text.trim()} 12:00`) !== null;
}

/** "18:30", on a 24-hour clock. */
export function isTimeInput(text: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(text.trim());
}

/** "2026-12-31 · 18:30", or just the day when no time was set. */
export function formatEventStart(event: { startDate?: string | null; startTime?: string | null }): string {
  if (!event.startDate) return 'TBD';
  return [event.startDate.slice(0, 10), event.startTime].filter(Boolean).join(' · ');
}

export function isToday(iso: string | undefined, now = new Date()): boolean {
  if (!iso) return false;
  const date = new Date(iso);
  return !Number.isNaN(date.getTime()) && toDateInput(date) === toDateInput(now);
}

export function timeAgo(iso: string | undefined, now = Date.now()): string {
  const time = iso ? new Date(iso).getTime() : NaN;
  if (Number.isNaN(time)) return '';
  const minutes = Math.floor((now - time) / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)}h ago`;
  if (minutes < 7 * 24 * 60) return `${Math.floor(minutes / (24 * 60))}d ago`;
  return new Date(time).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}
