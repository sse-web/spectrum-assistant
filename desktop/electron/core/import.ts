import type {CalEvent, Contact} from '../../shared/types.js';
import {uid} from './time.js';

// vCard (.vcf) contacts: name from FN, numbers from TEL.
export function parseVcf(text: string): Omit<Contact, 'id'>[] {
  const out: Omit<Contact, 'id'>[] = [];
  for (const card of text.split(/BEGIN:VCARD/i).slice(1)) {
    const name = card.match(/^FN[^:]*:(.+)$/im)?.[1]?.trim();
    const tel = card.match(/^TEL[^:]*:(.+)$/im)?.[1]?.trim();
    if (name && tel) out.push({name, number: tel.replace(/[^\d+]/g, '')});
  }
  return out;
}

// CSV with a header row. Looks for a name column and a phone or mobile column.
export function parseCsv(text: string): Omit<Contact, 'id'>[] {
  const rows = text.split(/\r?\n/).filter(Boolean).map(r => r.split(',').map(c => c.replace(/^"|"$/g, '').trim()));
  if (rows.length < 2) return [];
  const head = rows[0].map(h => h.toLowerCase());
  const nameCol = head.findIndex(h => /^(full |display )?name$/.test(h));
  const first = head.findIndex(h => /first/.test(h));
  const last = head.findIndex(h => /last|family/.test(h));
  const phone = head.findIndex(h => /phone|mobile|number|tel/.test(h));
  if (phone < 0) return [];
  return rows.slice(1).flatMap(r => {
    const name = nameCol >= 0 ? r[nameCol] : [r[first], r[last]].filter(Boolean).join(' ');
    const number = (r[phone] ?? '').replace(/[^\d+]/g, '');
    return name && number ? [{name, number}] : [];
  });
}

function icsDate(v: string): {ms: number; allDay: boolean} | null {
  const m = v.match(/(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?/);
  if (!m) return null;
  const [, y, mo, d, h, mi, s, z] = m;
  if (!h) return {ms: new Date(+y, +mo - 1, +d).getTime(), allDay: true};
  return {ms: z ? Date.UTC(+y, +mo - 1, +d, +h, +mi, +s) : new Date(+y, +mo - 1, +d, +h, +mi, +s).getTime(), allDay: false};
}

// iCalendar (.ics) events. Repeating events are imported once, at their first date.
export function parseIcs(text: string): CalEvent[] {
  const unfolded = text.replace(/\r?\n[ \t]/g, '');
  const out: CalEvent[] = [];
  for (const block of unfolded.split(/BEGIN:VEVENT/i).slice(1)) {
    const title = block.match(/^SUMMARY[^:]*:(.+)$/im)?.[1]?.replace(/\\,/g, ',').trim();
    const start = icsDate(block.match(/^DTSTART[^:]*:(.+)$/im)?.[1] ?? '');
    const end = icsDate(block.match(/^DTEND[^:]*:(.+)$/im)?.[1] ?? '');
    if (title && start) out.push({id: uid(), title, start: start.ms, end: end?.ms ?? start.ms + 3600000, allDay: start.allDay, source: 'ics'});
  }
  return out;
}
