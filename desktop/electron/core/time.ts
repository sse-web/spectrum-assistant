export const norm = (s: string) =>
  s.toLowerCase().replace(/([ap])\.m\.?/g, '$1m').replace(/[.?!,]+$/g, '').replace(/\s+/g, ' ').trim();

export type When = {at: number; daily: boolean; matched: string};

// Understands "in 10 minutes", "at 6 pm", "at 7:30", "tomorrow at 9", and "every day".
export function parseWhen(t: string, now = new Date()): When | null {
  const daily = /\b(every ?day|daily)\b/.test(t);
  const rel = t.match(/\bin (\d+) (second|minute|min|hour)s?\b/);
  if (rel) {
    const unit = rel[2].startsWith('h') ? 3600000 : rel[2].startsWith('s') ? 1000 : 60000;
    return {at: now.getTime() + Number(rel[1]) * unit, daily, matched: rel[0]};
  }
  const abs = t.match(/\b(?:at|for) (\d{1,2})(?::(\d{2}))? ?(am|pm)?\b/);
  if (abs && Number(abs[1]) < 24 && Number(abs[2] ?? 0) < 60) {
    let h = Number(abs[1]);
    if (abs[3]) h = (h % 12) + (abs[3] === 'pm' ? 12 : 0);
    const d = new Date(now);
    d.setHours(h, Number(abs[2] ?? 0), 0, 0);
    if (/\btomorrow\b/.test(t)) d.setDate(d.getDate() + 1);
    // With no am or pm, take whichever time comes next.
    while (d.getTime() <= now.getTime()) d.setHours(d.getHours() + (!abs[3] && h <= 12 ? 12 : 24));
    return {at: d.getTime(), daily, matched: abs[0]};
  }
  return null;
}

export function cleanTitle(t: string, when: When | null, lead: RegExp): string {
  let s = t;
  if (when) s = s.replace(when.matched, ' ');
  s = s.replace(/\b(every ?day|daily|today|tomorrow)\b/g, ' ').replace(lead, ' ');
  s = s.replace(/\b(to|for|that)\b\s*$/, ' ').replace(/^\s*(to|for|that)\b/, ' ').replace(/\s+/g, ' ').trim();
  return s ? s[0].toUpperCase() + s.slice(1) : '';
}

export const dayStart = (ms: number) => new Date(ms).setHours(0, 0, 0, 0);
export const fmtTime = (ms: number) => new Date(ms).toLocaleTimeString('en-IN', {hour: 'numeric', minute: '2-digit'});
export const fmtDay = (ms: number, now = Date.now()) => {
  const diff = Math.round((dayStart(ms) - dayStart(now)) / 86400000);
  return diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : new Date(ms).toLocaleDateString('en-IN', {weekday: 'short', day: 'numeric', month: 'short'});
};
export const fmtWhen = (ms: number) => `${fmtDay(ms)} ${fmtTime(ms)}`;
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
