import vm from 'node:vm';
import type {Skill} from '../../shared/types.js';
import {uid} from './time.js';

export type SandboxRunResult = {
  ok: boolean;
  output: string;
  error?: string;
  durationMs: number;
};

// Executes user or AI-generated JavaScript skills inside an isolated Node vm context
// with zero filesystem, network, process, or require access and a strict timeout.
export function runSkillInSandbox(code: string, input: string, timeoutMs = 300): SandboxRunResult {
  const start = Date.now();
  const safeSandbox = Object.freeze({
    Math,
    Date,
    JSON,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    parseInt,
    parseFloat,
    isNaN,
    __input: String(input ?? ''),
  });
  const context = vm.createContext(Object.assign(Object.create(null), safeSandbox));
  try {
    const wrapped = `
      "use strict";
      ${code}
      if (typeof run !== 'function') {
        throw new Error('Skill must define a function named run(input).');
      }
      String(run(__input));
    `;
    const script = new vm.Script(wrapped, {filename: 'skill-sandbox.js'});
    const output = script.runInContext(context, {timeout: timeoutMs});
    return {ok: true, output: String(output ?? ''), durationMs: Date.now() - start};
  } catch (e: any) {
    return {
      ok: false,
      output: '',
      error: e?.message ?? String(e),
      durationMs: Date.now() - start,
    };
  }
}

export function slugifySkillName(instruction: string): string {
  const words = instruction
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 2 && !['that', 'for', 'the', 'and', 'with', 'skill', 'new', 'write', 'create', 'give', 'yourself'].includes(w))
    .slice(0, 3);
  return words.length ? words.join('_') : `custom_skill_${Date.now().toString(36).slice(-3)}`;
}

// Deterministic offline skill synthesizer used when local LLM isn't loaded yet or as fallback.
export function synthesizeSkillTemplate(instruction: string): {name: string; code: string; sampleInput: string} {
  const lower = instruction.toLowerCase();
  const name = slugifySkillName(instruction);

  if (lower.includes('review')) {
    return {
      name: 'reply_to_review',
      sampleInput: 'Peak Roofing fixed our leak in one afternoon, but the first visit was rescheduled twice.',
      code: `function run(input) {
  const text = String(input || '').trim();
  const hasIssue = /late|reschedul|wait|delay|bad|issue|problem|twice/i.test(text);
  if (hasIssue) {
    return "Thank you for taking the time to share your experience. We're glad we resolved the core work quickly, and we genuinely apologize for the scheduling frustration. We've updated our dispatch checks so your next visit runs smoothly—we'd love the chance to earn 5 stars next time.";
  }
  return "Thank you so much for the kind review! We loved working with you and truly appreciate your trust. Reach out anytime you need us again.";
}`,
    };
  }

  if (lower.includes('summar') || lower.includes('meeting')) {
    return {
      name: 'meeting_summarizer',
      sampleInput: 'Discussed Q2 SEO plan with Marcus. Agreed to launch 3 new landing pages by Friday and review ad spend next Tuesday.',
      code: `function run(input) {
  const lines = String(input || '').split(/[.!?\\n]+/).map(s => s.trim()).filter(Boolean);
  const actions = lines.filter(l => /agree|launch|send|review|by |next |todo|will /i.test(l));
  return [
    'MEETING SUMMARY (' + lines.length + ' points)',
    ...lines.map((l, i) => (i + 1) + '. ' + l),
    '',
    'ACTION ITEMS:',
    ...(actions.length ? actions.map(a => '- ' + a) : ['- Confirm next steps with team']),
  ].join('\\n');
}`,
    };
  }

  if (lower.includes('proposal') || lower.includes('email') || lower.includes('welcome')) {
    return {
      name,
      sampleInput: 'Luna Bakery — website redesign and local SEO package',
      code: `function run(input) {
  const topic = String(input || 'your upcoming project').trim();
  return [
    'Hi there,',
    '',
    'Thanks for reaching out about ' + topic + '. Based on our conversation, here is a clean 3-step plan:',
    '1. Quick audit & kickoff alignment (Week 1)',
    '2. Core build & local optimization (Weeks 2-3)',
    '3. Launch, tracking, and weekly performance check-ins',
    '',
    'Reply with a time that works for a 15-minute walkthrough and we can get started right away.',
  ].join('\\n');
}`,
    };
  }

  return {
    name,
    sampleInput: 'Sample input text to test this custom skill.',
    code: `function run(input) {
  const clean = String(input || '').trim();
  const words = clean ? clean.split(/\\s+/).length : 0;
  return 'Processed (' + words + ' words) for "${instruction.replace(/"/g, "'")}":\\n\\n' + clean;
}`,
  };
}

export function buildValidatedSkill(instruction: string, customCode?: string | null, customSample?: string): Skill {
  const tpl = synthesizeSkillTemplate(instruction);
  const code = customCode && customCode.includes('function run') ? customCode : tpl.code;
  const sampleInput = customSample?.trim() || tpl.sampleInput;
  const test = runSkillInSandbox(code, sampleInput);
  return {
    id: uid(),
    name: tpl.name,
    description: instruction.trim(),
    code,
    sampleInput,
    lastTestOutput: test.ok ? test.output : `Sandbox error: ${test.error}`,
    sandboxPassed: test.ok,
    createdAt: Date.now(),
  };
}
