import RNFS from 'react-native-fs';

export type MobileSkill = {
  id: string;
  name: string;
  description: string;
  code: string;
  sampleInput: string;
  lastTestOutput: string;
  sandboxPassed: boolean;
  createdAt: number;
};

export type SandboxResult = {
  ok: boolean;
  output: string;
  error?: string;
  durationMs: number;
};

const FILE = `${RNFS.DocumentDirectoryPath}/agent_skills.json`;

const DEFAULT_SKILLS: MobileSkill[] = [
  {
    id: 'sk_review',
    name: 'reply_to_review',
    description: 'Replies to Google reviews warmly while owning any scheduling issue.',
    code: `function run(input) {
  const text = String(input || '').trim();
  const hasIssue = /reschedul|late|wait|delay|issue|problem|twice/i.test(text);
  if (hasIssue) {
    return "Thank you for sharing your honest feedback! We're glad we resolved the core work quickly, and we sincerely apologize for the rescheduling bumps. We'd love to welcome you back for a seamless 5-star visit.";
  }
  return "Thank you so much for the wonderful review! We truly appreciate your support and look forward to helping you again soon.";
}`,
    sampleInput: 'Peak Roofing fixed our leak in one afternoon, but the first visit was rescheduled twice.',
    lastTestOutput:
      "Thank you for sharing your honest feedback! We're glad we resolved the core work quickly, and we sincerely apologize for the rescheduling bumps. We'd love to welcome you back for a seamless 5-star visit.",
    sandboxPassed: true,
    createdAt: Date.now(),
  },
];

// Executes skill code with network/global APIs shadowed to undefined so it stays isolated.
export function runSkillInSandbox(code: string, input: string): SandboxResult {
  const start = Date.now();
  try {
    const fn = new Function(
      'input',
      'fetch',
      'XMLHttpRequest',
      'WebSocket',
      'global',
      'globalThis',
      'window',
      'process',
      `"use strict";\n${code}\nif (typeof run !== 'function') throw new Error('Skill must define function run(input).');\nreturn String(run(input));`,
    );
    const out = fn(String(input ?? ''), undefined, undefined, undefined, undefined, undefined, undefined, undefined);
    return {ok: true, output: String(out ?? ''), durationMs: Math.max(1, Date.now() - start)};
  } catch (e: any) {
    return {ok: false, output: '', error: e?.message ?? String(e), durationMs: Math.max(1, Date.now() - start)};
  }
}

function slugify(instruction: string): string {
  const words = instruction
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 2 && !['that', 'for', 'the', 'and', 'with', 'skill', 'new', 'write', 'create', 'give'].includes(w))
    .slice(0, 3);
  return words.length ? words.join('_') : `skill_${Date.now().toString(36).slice(-3)}`;
}

function synthesize(instruction: string): {name: string; code: string; sampleInput: string} {
  const lower = instruction.toLowerCase();
  if (lower.includes('review')) {
    return {
      name: 'reply_to_review',
      sampleInput: DEFAULT_SKILLS[0].sampleInput,
      code: DEFAULT_SKILLS[0].code,
    };
  }
  if (lower.includes('summar') || lower.includes('meeting')) {
    return {
      name: 'meeting_summarizer',
      sampleInput: 'Met with Marcus on Q2 SEO. Launch 3 landing pages by Friday and review ad spend Tuesday.',
      code: `function run(input) {
  const lines = String(input || '').split(/[.!?\\n]+/).map(s => s.trim()).filter(Boolean);
  const actions = lines.filter(l => /launch|send|review|by |next |todo|will /i.test(l));
  return ['SUMMARY (' + lines.length + ' points)', ...lines.map((l, i) => (i + 1) + '. ' + l), '', 'ACTION ITEMS:', ...(actions.length ? actions.map(a => '- ' + a) : ['- Confirm next steps'])].join('\\n');
}`,
    };
  }
  if (lower.includes('proposal') || lower.includes('welcome') || lower.includes('email')) {
    return {
      name: slugify(instruction),
      sampleInput: 'Luna Bakery — website redesign & Google Maps SEO',
      code: `function run(input) {
  const topic = String(input || 'your project').trim();
  return 'Hi there,\\n\\nThanks for reaching out about ' + topic + '. Here is a quick 3-step plan:\\n1. Audit & kickoff (Week 1)\\n2. Core build & optimization (Weeks 2-3)\\n3. Launch & weekly tracking\\n\\nReply with a time that works for a 15-minute call!';
}`,
    };
  }
  return {
    name: slugify(instruction),
    sampleInput: 'Sample input to test this custom skill.',
    code: `function run(input) {
  const clean = String(input || '').trim();
  const words = clean ? clean.split(/\\s+/).length : 0;
  return 'Processed (' + words + ' words):\\n' + clean;
}`,
  };
}

export async function loadSkills(): Promise<MobileSkill[]> {
  try {
    if (!(await RNFS.exists(FILE))) return DEFAULT_SKILLS;
    const parsed = JSON.parse(await RNFS.readFile(FILE, 'utf8'));
    return Array.isArray(parsed) && parsed.length ? parsed : DEFAULT_SKILLS;
  } catch {
    return DEFAULT_SKILLS;
  }
}

export async function createSkill(instruction: string): Promise<MobileSkill[]> {
  const list = await loadSkills();
  const tpl = synthesize(instruction);
  const test = runSkillInSandbox(tpl.code, tpl.sampleInput);
  const next: MobileSkill = {
    id: `sk_${Date.now().toString(36)}`,
    name: tpl.name,
    description: instruction.trim(),
    code: tpl.code,
    sampleInput: tpl.sampleInput,
    lastTestOutput: test.ok ? test.output : `Sandbox error: ${test.error}`,
    sandboxPassed: test.ok,
    createdAt: Date.now(),
  };
  const updated = [next, ...list];
  await RNFS.writeFile(FILE, JSON.stringify(updated), 'utf8');
  return updated;
}
