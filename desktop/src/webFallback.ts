import {
  BRAINS,
  DEFAULT_SETTINGS,
  EARS,
  type BrainId,
  type CalEvent,
  type Client,
  type Data,
  type EarsId,
  type ModelState,
  type PrepResult,
  type Skill,
} from '../shared/types';
import type {SpectrumBridge} from './api';

// In-browser fallback used only when previewing the UI via `npm run dev:web` (e.g., on a phone browser or Codespaces).
// In the real Electron Windows app, preload.ts provides window.spectrum backed by node-llama-cpp, Whisper ONNX, and Kokoro ONNX.
export function installWebFallbackIfNeeded() {
  if (window.spectrum) return;

  const listeners = new Map<string, Set<(p: any) => void>>();
  const emit = (ch: string, payload?: any) => listeners.get(ch)?.forEach(fn => fn(payload));

  const now = Date.now();
  const tom = (h: number) => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(h, 0, 0, 0);
    return d.getTime();
  };
  const ago = (days: number) => now - days * 86_400_000;

  const makeInitial = (): Data => ({
    settings: {...DEFAULT_SETTINGS, setupDone: true},
    leadsThisMonth: 1045,
    reviewsCount: 142,
    events: [
      {id: 'ev1', title: 'Northside Dental — SEO Audit', start: tom(9), end: tom(10), status: 'busy', clientName: 'Northside Dental', source: 'local'},
      {id: 'ev2', title: 'Team stand-up', start: tom(10), end: tom(11), status: 'busy', source: 'local'},
      {id: 'ev3', title: 'Lunch', start: tom(12), end: tom(13), status: 'busy', source: 'local'},
      {id: 'ev4', title: 'Peak Roofing — Strategy Call', start: tom(14), end: tom(15), status: 'busy', clientName: 'Peak Roofing', source: 'local'},
      {id: 'ev5', title: 'Content review', start: tom(16), end: tom(17), status: 'busy', source: 'local'},
    ],
    clients: [
      {id: 'c1', name: 'Emma Vance', company: 'Luna Bakery', service: 'Website Redesign', activityScore: 84, lastContactAt: ago(1), notes: ['Wants online cake pre-orders & Google Maps ranking']},
      {id: 'c2', name: 'Marcus Reid', company: 'Peak Roofing', service: 'Local SEO & Ads', activityScore: 95, lastContactAt: ago(2), notes: ['Inbound calls +42% after emergency repair campaign']},
      {id: 'c3', name: 'Dr. Priya Nair', company: 'Northside Dental', service: 'Monthly SEO', activityScore: 88, lastContactAt: ago(3), notes: ['New patient bookings up 28%']},
      {id: 'c4', name: 'Clara Brooks', company: 'Copper Kettle Cafe', service: 'Google Maps & Reviews', activityScore: 36, lastContactAt: ago(44), notes: ['No touchpoint since October']},
      {id: 'c5', name: 'Owen Patel', company: 'Pine Landscaping', service: 'Lead Generation', activityScore: 30, lastContactAt: ago(52), notes: ['Paused winter ads; spring prep coming up']},
      {id: 'c6', name: 'Hannah Lim', company: 'Lumen Opticians', service: 'Website & Booking', activityScore: 28, lastContactAt: ago(47), notes: ['Quiet for 6+ weeks']},
      {id: 'c7', name: 'Nadia Chen', company: 'Velvet Florist', service: 'E-commerce SEO', activityScore: 62, lastContactAt: ago(18), notes: ['Cooling off — check in next week']},
      {id: 'c8', name: 'Devon Cole', company: 'Summit Solar', service: 'Paid Search', activityScore: 91, lastContactAt: ago(4), notes: ['High-ticket residential solar leads']},
      {id: 'c9', name: 'Ethan Ross', company: 'Ironworks Gym', service: 'Local Reviews', activityScore: 41, lastContactAt: ago(36), notes: ['Quiet for 36 days']},
      {id: 'c10', name: 'Lucas Meyer', company: 'Metro Auto Glass', service: 'Local Pack SEO', activityScore: 33, lastContactAt: ago(39), notes: ['Quiet for 39 days']},
    ],
    skills: [
      {
        id: 'sk1',
        name: 'reply_to_review',
        description: 'Replies to Google reviews warmly while owning any scheduling issues.',
        code: `function run(input) {\n  const text = String(input || '').trim();\n  const hasIssue = /reschedul|late|wait|delay|twice/i.test(text);\n  if (hasIssue) return "Thank you for your honest feedback! We're glad we fixed the issue quickly, and we sincerely apologize for the rescheduling bumps. We'd love to welcome you back for a 5-star experience.";\n  return "Thank you so much for the kind review! We truly appreciate your support and look forward to helping you again.";\n}`,
        sampleInput: 'Peak Roofing fixed our leak in one afternoon, but the first visit was rescheduled twice.',
        lastTestOutput: "Thank you for your honest feedback! We're glad we fixed the issue quickly, and we sincerely apologize for the rescheduling bumps. We'd love to welcome you back for a 5-star experience.",
        sandboxPassed: true,
        createdAt: now - 3600_000,
      },
    ],
    tasks: [
      {id: 't1', title: 'Review quiet client drafts in Second Brain', done: false},
      {id: 't2', title: 'Prepare Peak Roofing strategy agenda', done: false},
    ],
    memories: [
      {id: 'm1', title: 'Peak Roofing — Client Dossier', content: 'Marcus Reid. Emergency repair ads lifted leads by 42%. Expanding to gutter replacement.', tags: ['peak roofing', 'ads'], at: ago(2)},
      {id: 'm2', title: 'Luna Bakery — Inbound Lead', content: 'Emma wants a website redesign and better Google ranking.', tags: ['luna bakery', 'emma'], at: ago(1)},
    ],
    activity: [
      {id: 'a1', kind: 'system', text: 'Web Preview Mode active (for testing Desktop UI on phone/browser)', at: now - 5000},
    ],
    callMessages: [
      {id: 'cm1', speaker: 'agent', text: "Good afternoon, Spectrum Office. I'm Spectrum—how can I help you today?", at: now - 30_000},
      {id: 'cm2', speaker: 'caller', text: "Hi! I'm Emma from Luna Bakery. I'd like to book a call about a new website and ranking on Google.", heardByWhisper: true, at: now - 20_000},
      {id: 'cm3', speaker: 'agent', text: 'That sounds great, Emma. We have free slots at 11:00 AM, 1:00 PM, 3:00 PM, and 5:00 PM tomorrow. Which works best?', at: now - 10_000},
    ],
  });

  let state: Data = makeInitial();
  const uid = () => `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

  const runSafe = (code: string, input: string) => {
    const t0 = performance.now();
    try {
      const fn = new Function('input', `"use strict"; ${code}\nreturn typeof run === 'function' ? String(run(input)) : 'Missing run(input)';`);
      return {ok: true, output: String(fn(input)), durationMs: Math.round(performance.now() - t0)};
    } catch (e: any) {
      return {ok: false, output: '', error: e?.message ?? String(e), durationMs: Math.round(performance.now() - t0)};
    }
  };

  const bridge: SpectrumBridge = {
    isDesktop: false,
    data: {
      all: async () => structuredClone(state),
      set: async (key, value) => {
        (state as any)[key] = structuredClone(value);
        emit('data:changed');
        return true;
      },
    },
    ask: async (text, _speak, heardByWhisper = false) => {
      const id = uid();
      state.callMessages = [...state.callMessages, {id: uid(), speaker: 'caller', text, heardByWhisper, at: Date.now()}];
      emit('data:changed');
      const lower = text.toLowerCase();
      let reply = 'Got it! In Web Preview mode, try booking 3pm, scanning quiet clients, creating a skill, or prepping Peak Roofing.';
      const slot = lower.match(/\b(9|10|11|12|1|2|3|4|5)\s*(am|pm)?\b/);
      if (/\b(3|1|5|11)\b/.test(lower) && /\b(slot|book|do|pick|pm|am)\b/.test(lower) && slot) {
        let h = Number(slot[1]);
        if (slot[2] === 'pm' && h < 12) h += 12;
        else if (!slot[2] && h <= 5) h += 12;
        const r = await bridge.call.book(h, 'Emma', 'Luna Bakery');
        reply = r.text;
      } else if (/quiet|city/.test(lower)) {
        const res = await bridge.city.scan();
        reply = `${res.quiet.length} clients have gone quiet. Drafted follow-ups for ${res.topThree.map((c: Client) => c.company).join(', ')}.`;
        emit('ui:tab', 'city');
      } else if (/skill/.test(lower)) {
        const sk = await bridge.skills.create(text);
        reply = `Upgrade complete. Created and sandbox-tested skill "${sk.name}".`;
        emit('ui:tab', 'skills');
      } else if (/prep/.test(lower)) {
        const p = await bridge.control.prep('c2');
        reply = `Prepared ${p.clientName} agenda and started your 30-minute focus timer.`;
        emit('ui:tab', 'control');
        emit('ui:focus', {minutes: 30, label: p.clientName});
        emit('ui:prep', p);
      } else if (/everything|command/.test(lower)) {
        reply = `Command Center: ${state.clients.length} clients, ${state.skills.length} skills, 0 bytes sent to cloud.`;
        emit('ui:tab', 'command');
      }
      window.setTimeout(() => {
        state.callMessages = [...state.callMessages, {id: uid(), speaker: 'agent', text: reply, at: Date.now()}];
        emit('ask:text', {id, text: reply});
        emit('ask:done', {id, text: reply});
        emit('data:changed');
        emit('tts:end', {id});
      }, 350);
      return id;
    },
    stop: async () => {},
    transcribe: async () => '',
    models: {
      status: async (): Promise<ModelState[]> => [
        ...(Object.keys(BRAINS) as BrainId[]).map(id => ({kind: 'brain' as const, id, label: BRAINS[id].label, shortLabel: BRAINS[id].shortLabel, size: BRAINS[id].size, installed: id === 'qwen2.5-7b'})),
        {kind: 'voice', id: 'kokoro', label: 'Kokoro-82M · ONNX Voice', shortLabel: 'Kokoro', size: '90 MB', installed: true},
        ...(Object.keys(EARS) as EarsId[]).map(id => ({kind: 'ears' as const, id, label: EARS[id].label, shortLabel: EARS[id].shortLabel, size: EARS[id].size, installed: id === 'base'})),
      ],
      download: async () => true,
    },
    sys: {
      metrics: async () => ({cpuPct: 14, memUsedGb: 6.2, memTotalGb: 16, memPct: 39, cloudCalls: 0, cloudBytes: 0, platform: 'web-preview'}),
    },
    city: {
      scan: async () => {
        const quiet = state.clients.filter(c => (Date.now() - c.lastContactAt) / 86_400_000 >= 30).sort((a, b) => a.lastContactAt - b.lastContactAt);
        const topThree = quiet.slice(0, 3);
        topThree.forEach(c => {
          c.draftFollowUp = `Hi ${c.name.split(' ')[0]}, checking in on ${c.company}'s ${c.service}! I spotted a quick growth idea for this month—want a 2-minute summary?`;
        });
        state.activity = [{id: uid(), kind: 'city', text: `Scanned ${quiet.length} quiet clients & drafted ${topThree.length} follow-ups`, at: Date.now()}, ...state.activity];
        emit('data:changed');
        return {quiet, topThree};
      },
    },
    call: {
      book: async (hour, callerName, callerCompany) => {
        const busy = state.events.some(e => new Date(e.start).getHours() === hour);
        if (busy) return {ok: false, text: `${hour > 12 ? hour - 12 : hour}:00 PM is already busy.`};
        const ev: CalEvent = {id: uid(), title: `${callerName} — ${callerCompany}`, start: tom(hour), end: tom(hour + 1), status: 'booked', clientName: callerCompany, source: 'local'};
        state.events = [...state.events, ev].sort((a, b) => a.start - b.start);
        state.activity = [{id: uid(), kind: 'booking', text: `Booked ${callerName} (${callerCompany}) at ${hour > 12 ? hour - 12 : hour}:00 ${hour >= 12 ? 'PM' : 'AM'}`, at: Date.now()}, ...state.activity];
        emit('data:changed');
        return {ok: true, text: `Absolutely, ${hour > 12 ? hour - 12 : hour}:00 ${hour >= 12 ? 'PM' : 'AM'} it is. Looking forward to it, ${callerName}!`};
      },
    },
    skills: {
      create: async instruction => {
        const code = `function run(input) {\n  const text = String(input || '').trim();\n  return "Skill output for ${instruction.replace(/"/g, "'")}:\\n" + text;\n}`;
        const sample = 'Sample input for testing';
        const res = runSafe(code, sample);
        const sk: Skill = {
          id: uid(),
          name: instruction.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 24) || 'custom_skill',
          description: instruction,
          code,
          sampleInput: sample,
          lastTestOutput: res.output,
          sandboxPassed: res.ok,
          createdAt: Date.now(),
        };
        state.skills = [sk, ...state.skills];
        emit('data:changed');
        return sk;
      },
      run: async (code, input) => runSafe(code, input),
    },
    control: {
      prep: async clientId => {
        const c = state.clients.find(x => x.id === clientId) ?? state.clients[0];
        const res: PrepResult = {
          clientName: c.company,
          agendaPath: `agendas/agenda-${c.company.toLowerCase().replace(/\s+/g, '-')}.txt`,
          agendaText: `CALL PREP AGENDA — ${c.company} (${c.name})\nService: ${c.service}\nNotes:\n- ${c.notes.join('\n- ')}\n\nFocus timer: 30 minutes.`,
          launchedApps: ['Preview Mode (Windows launches Notepad.exe)'],
          focusMinutes: 30,
        };
        return res;
      },
      action: async action => `Action "${action}" executes natively on Windows Electron.`,
    },
    memory: {
      search: async q =>
        state.memories
          .filter(m => `${m.title} ${m.content}`.toLowerCase().includes(q.toLowerCase()))
          .map(m => ({id: m.id, title: m.title, snippet: m.content, score: 0.9})),
    },
    resetDemo: async () => {
      state = makeInitial();
      emit('data:changed');
      return true;
    },
    on: (ch, cb) => {
      if (!listeners.has(ch)) listeners.set(ch, new Set());
      listeners.get(ch)!.add(cb);
      return () => listeners.get(ch)?.delete(cb);
    },
  };

  window.spectrum = bridge;
}
