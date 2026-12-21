import type {CalEvent, CallLog, Client, Contact, Reminder, Settings, Task} from '../../shared/types.js';
import {DEFAULT_SETTINGS} from '../../shared/types.js';
import type {Store} from './store.js';
import {cleanTitle, dayStart, fmtDay, fmtTime, fmtWhen, norm, parseWhen, uid} from './time.js';

export type Reply = {text: string; quiet?: boolean};
export type Ctx = {
  store: Store;
  now?: () => Date;
  openExternal: (url: string) => Promise<void>;
  headlines: (said: string) => Promise<{topic: string; items: string[]}>;
  weather: (city: string) => Promise<string | null>;
  wipe: () => void;
  state: {pendingReset: boolean};
};

const ok = (text: string): Reply => ({text: `✓ ${text}`, quiet: true});
const title = (n: string) => n.trim().replace(/\b\w/g, c => c.toUpperCase());
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

const APPS: Record<string, string> = {
  youtube: 'https://www.youtube.com', whatsapp: 'whatsapp://', gmail: 'https://mail.google.com', google: 'https://www.google.com',
  maps: 'https://maps.google.com', spotify: 'spotify:', instagram: 'https://www.instagram.com', settings: 'ms-settings:',
  calculator: 'calculator:', outlook: 'outlook:', mail: 'mailto:', github: 'https://github.com', chatgpt: 'https://chatgpt.com',
};

// ---- helpers for names spoken a little differently from how they are saved
const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
function lev(a: string, b: string) {
  const d = Array.from({length: a.length + 1}, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
const near = (x: string, y: string) => x === y || ((x.length >= 4 || y.length >= 4) && (x.startsWith(y) || y.startsWith(x) || lev(x, y) <= 1));
export function matchScore(query: string, name: string) {
  const q = words(query), n = words(name);
  if (!n.length || !q.length) return 0;
  return q.filter(w => n.some(x => near(w, x))).length / q.length - Math.max(0, n.length - q.length) * 0.05;
}

// ---- time helpers for the planner
const clock = (ms: number) => {
  const d = new Date(ms);
  const h = d.getHours() % 12 || 12;
  return `${h}${d.getMinutes() ? ':' + String(d.getMinutes()).padStart(2, '0') : ''} ${d.getHours() < 12 ? 'AM' : 'PM'}`;
};

export function busyBlocks(store: Store, dayMs: number): [number, number][] {
  const s = dayStart(dayMs), e = s + 86400000;
  const events = store.get<CalEvent[]>('events', []).filter(x => !x.allDay && x.end > s && x.start < e).map(x => [x.start, x.end] as [number, number]);
  const rem = store.get<Reminder[]>('reminders', []).flatMap(r => {
    let at = r.at;
    while (r.daily && at < s) at += 86400000;
    return at >= s && at < e ? [[at, at + 1800000] as [number, number]] : [];
  });
  return [...events, ...rem].sort((a, b) => a[0] - b[0]);
}

export function freeGaps(store: Store, dayMs: number, now = Date.now()): [number, number][] {
  const s = dayStart(dayMs);
  let from = Math.max(s + 9 * 3600000, dayStart(now) === s ? Math.ceil(now / 1800000) * 1800000 : 0);
  const until = s + 21 * 3600000;
  const gaps: [number, number][] = [];
  for (const [a, b] of busyBlocks(store, dayMs)) {
    if (a - from >= 3600000) gaps.push([from, Math.min(a, until)]);
    from = Math.max(from, b);
  }
  if (until - from >= 3600000) gaps.push([from, until]);
  return gaps;
}

export async function runCommand(said: string, ctx: Ctx): Promise<Reply | null> {
  const now = ctx.now?.() ?? new Date();
  const t = norm(said);
  const raw = said.trim().replace(/[.!?]+$/, '');
  const {store} = ctx;
  let m: RegExpMatchArray | null;

  // Reset needs two steps so it can never happen by accident.
  if (ctx.state.pendingReset) {
    ctx.state.pendingReset = false;
    if (/\bconfirm\b/.test(t)) {
      ctx.wipe();
      return {text: "Done. I'm brand new. What should I call you?"};
    }
    return {text: 'Okay, I will keep everything.'};
  }
  if (/^(reset|destroy|wipe|erase) (everything|yourself)$|^(start over|new person)$/.test(t)) {
    ctx.state.pendingReset = true;
    return {text: 'This erases everything I know about you. Say confirm to continue.'};
  }

  if ((m = raw.match(/^(?:my name is|call me) (\w+)/i))) {
    const s = store.get<Settings>('settings', DEFAULT_SETTINGS);
    store.set('settings', {...s, name: title(m[1])});
    return {text: `Nice to meet you, ${title(m[1])}.`};
  }

  // ---- memory
  if ((m = raw.match(/^remember(?: that)? (.+)/i))) {
    store.set('memory', [...store.get<string[]>('memory', []), m[1].trim()].slice(-60));
    return ok('I will remember that.');
  }
  if (/^what do you (remember|know) about me/.test(t)) {
    const mem = store.get<string[]>('memory', []);
    return {text: mem.length ? `Here is what I remember. ${mem.slice(-8).join('. ')}.` : 'I do not remember anything yet.'};
  }
  if (/^forget everything/.test(t)) {
    store.set('memory', []);
    return ok('Memory cleared.');
  }

  // ---- calls: "call 9876543210", "call Rohan Rai Allen"
  if ((m = t.match(/^(?:call|phone|dial|ring) (.+)$/)) && !/^(me|back)\b/.test(m[1])) {
    const digits = m[1].replace(/[\s-]/g, '');
    let name = digits, number = digits;
    if (!/^\+?\d{6,15}$/.test(digits)) {
      const best = store.get<Contact[]>('contacts', []).map(c => ({c, s: matchScore(m![1], c.name)})).filter(x => x.s >= 0.6).sort((a, b) => b.s - a.s)[0];
      if (!best) return {text: `I couldn't find ${m[1]} in your contacts. Import them in the Calls panel.`};
      name = best.c.name;
      number = best.c.number;
    }
    await ctx.openExternal(`tel:${number}`);
    store.set('calls', [{id: uid(), name, number, at: Date.now()}, ...store.get<CallLog[]>('calls', [])].slice(0, 100));
    return ok(`Calling ${name}.`);
  }

  // ---- apps, search, time
  if ((m = t.match(/^(?:please )?open ([a-z ]+)$/)) && APPS[m[1].trim()]) {
    await ctx.openExternal(APPS[m[1].trim()]);
    return ok(`Opening ${m[1].trim()}.`);
  }
  if ((m = t.match(/^(?:search for|search|look up|google) (.+)/))) {
    await ctx.openExternal(`https://www.google.com/search?q=${encodeURIComponent(m[1])}`);
    return ok(`Searching for ${m[1]}.`);
  }
  if (/^what('s| is) the time|^what time is it/.test(t)) return {text: `It's ${fmtTime(now.getTime())}.`};
  if (/^what('s| is) (the )?(date|day)( today)?$|^what day is it/.test(t)) {
    return {text: `It's ${now.toLocaleDateString('en-IN', {weekday: 'long', day: 'numeric', month: 'long'})}.`};
  }

  // ---- live information
  if (/\bnews\b|\bheadlines?\b/.test(t)) {
    const {topic, items} = await ctx.headlines(raw);
    if (!items.length) return {text: "I couldn't load the news right now. Please try again in a moment."};
    const ord = ['First', 'Second', 'Third', 'Fourth'];
    return {text: `${topic ? `Here is the latest on ${topic}.` : 'Here are the top headlines.'} ${items.map((h, i) => `${ord[i]}, ${h}.`).join(' ')}`};
  }
  if (/\b(weather|forecast|temperature)\b/.test(t)) {
    const city = (t.match(/\bin ([a-z ]+?)(?: today| tomorrow| now)?$/)?.[1] ?? store.get<Settings>('settings', DEFAULT_SETTINGS).city).trim();
    if (!city) return {text: 'Tell me a city, like weather in Delhi, or set your city in Settings.'};
    return {text: (await ctx.weather(city)) ?? `I couldn't get the weather for ${city}.`};
  }

  // ---- reminders
  if (/\b(clear|delete|cancel) (all )?(my )?reminders\b/.test(t)) {
    store.set('reminders', []);
    return ok('I cleared all your reminders.');
  }
  if (/\b(remind me|set (a |an )?(reminder|alarm)|wake me)/.test(t)) {
    const when = parseWhen(t, now);
    if (!when) return {text: 'Please include a time, like remind me to study at 6 pm.'};
    const text = cleanTitle(t, when, /.*?\b(remind me|reminder|alarm|wake me up|wake me)\b/) || 'Alarm';
    const r: Reminder = {id: uid(), title: text, at: when.at, daily: when.daily};
    store.set('reminders', [...store.get<Reminder[]>('reminders', []), r]);
    return ok(`Done. ${text}, ${fmtWhen(when.at)}${when.daily ? ', every day' : ''}.`);
  }
  if (/\b(my|the) reminders\b|what'?s coming up/.test(t)) {
    const list = store.get<Reminder[]>('reminders', []).filter(r => r.daily || r.at > now.getTime()).sort((a, b) => a.at - b.at);
    return {text: list.length ? list.slice(0, 5).map(r => `${r.title}, ${fmtWhen(r.at)}.`).join(' ') : 'You have nothing coming up.'};
  }

  // ---- calendar
  const day = new Date(now);
  if (t.includes('tomorrow')) day.setDate(day.getDate() + 1);
  const dayLabel = t.includes('tomorrow') ? 'tomorrow' : 'today';
  if (/free (slots?|time)/.test(t)) {
    const gaps = freeGaps(store, day.getTime(), now.getTime());
    return {text: gaps.length ? `You're free ${gaps.map(([a, b]) => `${clock(a)} to ${clock(b)}`).join(' and ')} ${dayLabel}.` : `You have no free slots ${dayLabel}.`};
  }
  if ((m = t.match(/^(?:schedule|add) (.+?)(?: (?:to|in|on) my (?:calendar|schedule|timetable))?$/)) && /\b(at|schedule|calendar|timetable)\b/.test(t) && !/\b(task|client|note)\b/.test(t)) {
    const when = parseWhen(t, now);
    if (when) {
      const text = cleanTitle(t, when, /^(schedule|add)\b|\b(to|in|on) my (calendar|schedule|timetable)\b/g) || 'Event';
      const busy = busyBlocks(store, when.at).some(([a, b]) => when.at < b && when.at + 3600000 > a);
      if (busy) return {text: 'That time is not free. Ask me for free slots.'};
      store.set('events', [...store.get<CalEvent[]>('events', []), {id: uid(), title: text, start: when.at, end: when.at + 3600000, source: 'local'}]);
      return ok(`${text}, ${fmtWhen(when.at)}.`);
    }
  }
  if (/\b(calendar|timetable|schedule)\b/.test(t) && !/\b(add|schedule|book) /.test(t)) {
    const s = dayStart(day.getTime());
    const events = store.get<CalEvent[]>('events', []).filter(e => e.end > s && e.start < s + 86400000).map(e => ({at: e.start, text: e.title}));
    const rem = store.get<Reminder[]>('reminders', []).flatMap(r => {
      let at = r.at;
      while (r.daily && at < s) at += 86400000;
      return at >= s && at < s + 86400000 ? [{at, text: r.title}] : [];
    });
    const all = [...events, ...rem].sort((a, b) => a.at - b.at);
    return {text: all.length ? `${dayLabel === 'today' ? 'Today' : 'Tomorrow'}: ${all.map(x => `${x.text} at ${clock(x.at)}`).join(', ')}.` : `Nothing on your calendar ${dayLabel}.`};
  }
  if ((m = t.match(/^(?:cancel|delete|remove) (?:the )?(?:meeting|event|appointment) (.+)$/))) {
    const events = store.get<CalEvent[]>('events', []);
    const left = events.filter(e => !e.title.toLowerCase().includes(m![1]));
    if (left.length === events.length) return {text: `I couldn't find an event called ${m[1]}.`};
    store.set('events', left);
    return ok('Event cancelled.');
  }

  // ---- tasks
  if ((m = raw.match(/^add (?:a )?task (?:to )?(.+)/i))) {
    store.set('tasks', [...store.get<Task[]>('tasks', []), {id: uid(), title: m[1].trim(), done: false}]);
    return ok(`Added task: ${m[1].trim()}.`);
  }
  if ((m = t.match(/^(?:complete|finish|done|remove|delete) task (.+)/))) {
    const tasks = store.get<Task[]>('tasks', []);
    const hit = tasks.find(x => x.title.toLowerCase().includes(m![1]));
    if (!hit) return {text: `I couldn't find a task called ${m[1]}.`};
    store.set('tasks', tasks.map(x => (x === hit || x.id === hit.id ? {...x, done: true} : x)));
    return ok(`Completed: ${hit.title}.`);
  }
  if (/\bmy tasks\b/.test(t)) {
    const open = store.get<Task[]>('tasks', []).filter(x => !x.done);
    return {text: open.length ? `Your tasks: ${open.map(x => x.title).join(', ')}.` : 'You have no tasks.'};
  }

  // ---- clients
  const clients = store.get<Client[]>('clients', []);
  const find = (n: string) => clients.find(c => same(c.name, n));
  m = raw.match(/^(?:please )?(?:add|create|register|new)(?: a| an| the)?(?: new)? clients?(?: named| called| name)? (.+)$/i)
    ?? raw.match(/^(?:please )?add (.+?) (?:as|to)(?: a| my)?(?: new)? clients?(?: list)?$/i);
  if (m) {
    const added = m[1].split(/\s*(?:,|\band\b)\s*/i).map(title).filter(n => n && !find(n));
    store.set('clients', [...clients, ...added.map(name => ({id: uid(), name, notes: [], last: Date.now()}))]);
    return added.length ? ok(`Added ${added.join(', ')}.`) : {text: 'They are already clients.'};
  }
  if (/^(please )?(add|new|create)\b.*\bclients?\b/i.test(raw)) return {text: 'Say it like this: add client, then the name.'};
  if ((m = t.match(/^(?:add )?(?:a )?note (?:for|to) (.+?)(?: that|:|,) (.+)/))) {
    const c = find(m[1]);
    if (!c) return {text: `I don't have a client called ${m[1]}.`};
    c.notes.push(m[2]);
    c.last = Date.now();
    store.set('clients', clients);
    return ok('Note saved.');
  }
  if ((m = t.match(/^(?:i )?contacted (.+)/)) && find(m[1])) {
    find(m[1])!.last = Date.now();
    store.set('clients', clients);
    return ok('Marked as contacted today.');
  }
  if (/quiet clients|who.*gone quiet/.test(t)) {
    const quiet = clients.filter(c => (now.getTime() - c.last) / 86400000 > 30).map(c => c.name);
    return {text: quiet.length ? `Quiet for over a month: ${quiet.join(', ')}.` : 'Nobody has gone quiet.'};
  }
  if ((m = t.match(/^book (.+?) (?:(?:today|tomorrow) )?at (\d{1,2}(?::\d{2})?) ?(am|pm)/))) {
    const when = parseWhen(t, now);
    if (!when) return null;
    if (busyBlocks(store, when.at).some(([a, b]) => when.at < b && when.at + 3600000 > a)) return {text: 'That time is not free. Ask me for free slots.'};
    store.set('events', [...store.get<CalEvent[]>('events', []), {id: uid(), title: find(m[1]) ? `Call ${title(m[1])}` : title(m[1]), start: when.at, end: when.at + 3600000, source: 'local'}]);
    return ok(`Booked ${title(m[1])}, ${fmtWhen(when.at)}.`);
  }
  return null;
}
export {fmtDay};
