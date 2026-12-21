import type {ActivityItem, CalEvent, Client, MemoryNote, PrepResult, Skill, TabId} from '../../shared/types.js';
import {buildCallPrepAgenda, runCallPrepOnDesktop} from './osControl.js';
import {buildValidatedSkill} from './skills.js';
import {Store} from './store.js';
import {daysSince, formatHour, parseSlotHour, tomorrowAt, uid} from './time.js';

export type CommandCtx = {
  store: Store;
  prepDir: string;
  now?: () => Date;
  launchApps?: boolean;
  synthesizeSkillCode?: (instruction: string) => Promise<string | null>;
};

export type CommandOutcome = {
  text: string;
  switchTab?: TabId;
  focusMinutes?: number;
  prepResult?: PrepResult;
};

const HOURS = [9, 10, 11, 12, 13, 14, 15, 16, 17];

export function getFreeSlotHours(events: CalEvent[], now = new Date()): number[] {
  const taken = new Set<number>();
  for (const ev of events) {
    const d = new Date(ev.start);
    const tom = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    if (d.getFullYear() === tom.getFullYear() && d.getMonth() === tom.getMonth() && d.getDate() === tom.getDate()) {
      taken.add(d.getHours());
    }
  }
  return HOURS.filter(h => !taken.has(h));
}

export function logActivity(store: Store, kind: ActivityItem['kind'], text: string) {
  const list = store.get<ActivityItem[]>('activity', []);
  store.set('activity', [{id: uid(), kind, text, at: Date.now()}, ...list].slice(0, 60));
}

export function scanQuietClientsAndDraft(store: Store, nowMs = Date.now()): {quiet: Client[]; topThree: Client[]} {
  const clients = store.get<Client[]>('clients', []);
  const quiet = clients
    .filter(c => daysSince(c.lastContactAt, nowMs) >= 30)
    .sort((a, b) => a.lastContactAt - b.lastContactAt);

  const topThree = quiet.slice(0, 3);
  const topIds = new Set(topThree.map(c => c.id));

  const updated = clients.map(c => {
    if (!topIds.has(c.id)) return c;
    const days = daysSince(c.lastContactAt, nowMs);
    return {
      ...c,
      draftFollowUp:
        `Hi ${c.name.split(' ')[0]}, hope everything is going great at ${c.company}! ` +
        `It's been about ${days} days since we last checked in on your ${c.service}. ` +
        `I spotted a quick growth win we could roll out this month—want me to send over a 2-minute breakdown?`,
    };
  });

  store.set('clients', updated);
  const memories = store.get<MemoryNote[]>('memories', []);
  for (const c of topThree) {
    const title = `Draft Follow-Up — ${c.company}`;
    if (!memories.some(m => m.title === title)) {
      memories.unshift({
        id: uid(),
        title,
        content: updated.find(u => u.id === c.id)?.draftFollowUp ?? '',
        tags: ['draft', 'follow-up', c.company.toLowerCase()],
        at: nowMs,
      });
    }
  }
  store.set('memories', memories.slice(0, 100));
  logActivity(store, 'city', `Found ${quiet.length} quiet clients & drafted ${topThree.length} follow-ups`);
  return {quiet: updated.filter(c => daysSince(c.lastContactAt, nowMs) >= 30), topThree: updated.filter(c => topIds.has(c.id))};
}

export function bookTomorrowSlot(
  store: Store,
  hour: number,
  callerName = 'Emma',
  callerCompany = 'Luna Bakery',
  reason = 'Website & Local SEO Call',
  now = new Date(),
): {ok: boolean; text: string; event?: CalEvent} {
  const events = store.get<CalEvent[]>('events', []);
  const free = getFreeSlotHours(events, now);
  if (!free.includes(hour)) {
    const alt = free.slice(0, 3).map(formatHour).join(', ');
    return {
      ok: false,
      text: `${formatHour(hour)} is already booked tomorrow. Free slots are ${alt || 'none left'}.`,
    };
  }
  const event: CalEvent = {
    id: uid(),
    title: `${callerName} — ${callerCompany}`,
    start: tomorrowAt(hour, 0, now),
    end: tomorrowAt(hour + 1, 0, now),
    status: 'booked',
    clientName: callerCompany,
    reason,
    source: 'local',
  };
  const next = [...events, event].sort((a, b) => a.start - b.start);
  store.set('events', next);
  logActivity(store, 'booking', `Booked ${callerName} (${callerCompany}) for tomorrow at ${formatHour(hour)}`);
  return {
    ok: true,
    event,
    text: `Absolutely, ${formatHour(hour)} tomorrow is locked in for ${callerName} from ${callerCompany}. Looking forward to it!`,
  };
}

export async function runAgentCommand(raw: string, ctx: CommandCtx): Promise<CommandOutcome | null> {
  const text = raw.trim();
  const lower = text.toLowerCase();
  const now = ctx.now ? ctx.now() : new Date();

  // 1. Command Center ("show me everything")
  if (/\b(show me everything|command center|status report|overview)\b/.test(lower)) {
    const clients = ctx.store.get<Client[]>('clients', []);
    const events = ctx.store.get<CalEvent[]>('events', []);
    const skills = ctx.store.get<Skill[]>('skills', []);
    const booked = events.filter(e => e.status === 'booked').length;
    const drafts = clients.filter(c => !!c.draftFollowUp).length;
    logActivity(ctx.store, 'system', 'Opened Command Center overview');
    return {
      switchTab: 'command',
      text:
        `Here's everything: ${clients.length} clients indexed, ${booked} call${booked === 1 ? '' : 's'} booked, ` +
        `${drafts} follow-up draft${drafts === 1 ? '' : 's'} waiting in Second Brain, ${skills.length} self-written skill${skills.length === 1 ? '' : 's'} active, and zero bytes sent to the cloud.`,
    };
  }

  // 2. Client City / Quiet Clients
  if (/\b(jarvis city|client city|3d city|quiet clients?|who has gone quiet|cold clients?)\b/.test(lower)) {
    const {quiet, topThree} = scanQuietClientsAndDraft(ctx.store, now.getTime());
    const names = topThree.map(c => c.company).join(', ');
    return {
      switchTab: 'city',
      text: quiet.length
        ? `${quiet.length} clients have gone quiet for over 30 days. The darkest towers are ${names}. I've drafted a personalized follow-up for each in your Second Brain for review.`
        : 'All clients are active right now—no towers have gone dark.',
    };
  }

  // 3. Self-Writing Skill
  const skillMatch = text.match(/(?:give yourself a new skill|create a skill|write a skill|build a skill)\s+(?:that|to|for)?\s*(.+)/i);
  if (skillMatch) {
    const instruction = skillMatch[1].trim();
    const llmCode = ctx.synthesizeSkillCode ? await ctx.synthesizeSkillCode(instruction).catch(() => null) : null;
    const skill = buildValidatedSkill(instruction, llmCode);
    const list = ctx.store.get<Skill[]>('skills', []);
    ctx.store.set('skills', [skill, ...list]);
    logActivity(ctx.store, 'skill', `Wrote, sandbox-tested & installed skill: ${skill.name}`);
    return {
      switchTab: 'skills',
      text: skill.sandboxPassed
        ? `Upgrade complete. I wrote a new JavaScript skill called ${skill.name}, tested it inside the isolated sandbox, and installed it live.`
        : `I drafted ${skill.name}, but the sandbox check flagged an issue so you can inspect it before running.`,
    };
  }

  // 4. Call Prep / PC Control ("prep me for Peak Roofing call")
  const prepMatch = text.match(/\b(?:prep(?:are)? me for|prep for|get ready for)\s+(.+?)(?:\s+call|\s+meeting)?$/i);
  if (prepMatch) {
    const target = prepMatch[1].trim().toLowerCase();
    const clients = ctx.store.get<Client[]>('clients', []);
    const client =
      clients.find(c => c.company.toLowerCase().includes(target) || c.name.toLowerCase().includes(target)) ?? clients[0];
    if (!client) {
      return {switchTab: 'control', text: 'No client dossier found to prepare for.'};
    }
    const events = ctx.store.get<CalEvent[]>('events', []);
    const memories = ctx.store.get<MemoryNote[]>('memories', []);
    const prepResult = runCallPrepOnDesktop(ctx.prepDir, client, events, memories, ctx.launchApps !== false);
    logActivity(ctx.store, 'control', `Prepared desktop workspace & 30m focus timer for ${client.company}`);
    return {
      switchTab: 'control',
      focusMinutes: prepResult.focusMinutes,
      prepResult,
      text: `Taking the controls. I pulled ${client.company}'s file from your Second Brain, wrote a meeting agenda${
        prepResult.launchedApps.length ? ` (${prepResult.launchedApps.join(', ')})` : ''
      }, and started your 30-minute focus timer.`,
    };
  }

  // 5. Receptionist: check free slots tomorrow
  if (/\b(free slots?|open slots?|what times|available tomorrow|availability)\b/.test(lower)) {
    const free = getFreeSlotHours(ctx.store.get<CalEvent[]>('events', []), now);
    const formatted = free.map(formatHour).join(', ');
    return {
      switchTab: 'call',
      text: free.length
        ? `Looking at tomorrow's calendar, we have open slots at ${formatted}. Which time works best for you?`
        : "Tomorrow's calendar is completely full.",
    };
  }

  // 6. Receptionist: book a slot ("let's do 3pm", "book 3 pm for Emma")
  if (/\b(book|schedule|slot|let's do|lets do|pick|take)\b/.test(lower)) {
    const hour = parseSlotHour(lower);
    if (hour !== null) {
      const forMatch = text.match(/\bfor\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/);
      const caller = forMatch ? forMatch[1] : 'Emma';
      const company = caller.toLowerCase().includes('emma') ? 'Luna Bakery' : 'Client Call';
      const res = bookTomorrowSlot(ctx.store, hour, caller, company, 'Discovery Call', now);
      return {switchTab: 'call', text: res.text};
    }
  }

  return null;
}

export {buildCallPrepAgenda};
