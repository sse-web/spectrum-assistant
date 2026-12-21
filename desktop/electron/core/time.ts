export const uid = () => `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

export function startOfTomorrow(now = new Date()): Date {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
  return d;
}

export function tomorrowAt(hour: number, minute = 0, now = new Date()): number {
  const d = startOfTomorrow(now);
  d.setHours(hour, minute, 0, 0);
  return d.getTime();
}

export function formatHour(hour: number): string {
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h}:00 ${suffix}`;
}

export function daysAgo(days: number, now = Date.now()): number {
  return now - days * 86_400_000;
}

export function daysSince(ts: number, now = Date.now()): number {
  return Math.max(0, Math.floor((now - ts) / 86_400_000));
}

export function parseSlotHour(text: string): number | null {
  const m = text.toLowerCase().match(/\b(9|10|11|12|1|2|3|4|5)\s*(?::00)?\s*(am|pm)?\b/);
  if (!m) return null;
  let h = Number(m[1]);
  const mer = m[2];
  if (mer === 'pm' && h < 12) h += 12;
  else if (mer === 'am' && h === 12) h = 0;
  else if (!mer) {
    if (h >= 1 && h <= 5) h += 12;
  }
  return h >= 9 && h <= 17 ? h : null;
}
