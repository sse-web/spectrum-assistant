export type BrainId = 'qwen2.5-7b' | 'qwen2.5-3b' | 'qwen3.5-2b' | 'qwen3.5-0.8b';
export type EarsId = 'tiny' | 'base' | 'small';
export type TabId = 'call' | 'city' | 'skills' | 'command' | 'control';

export type Settings = {
  name: string;
  officeName: string;
  voice: string;
  speed: number;
  persona: 'friendly' | 'professional' | 'witty';
  length: 'short' | 'medium' | 'long';
  brain: BrainId;
  ears: EarsId;
  speak: boolean;
  setupDone: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  name: 'User',
  officeName: 'Spectrum Office',
  voice: 'bm_george',
  speed: 1.0,
  persona: 'professional',
  length: 'short',
  brain: 'qwen2.5-7b',
  ears: 'base',
  speak: true,
  setupDone: false,
};

export type CalEvent = {
  id: string;
  title: string;
  start: number;
  end: number;
  status: 'busy' | 'booked';
  clientName?: string;
  reason?: string;
  source: 'local' | 'ics';
};

export type Client = {
  id: string;
  name: string;
  company: string;
  service: string;
  notes: string[];
  activityScore: number; // 10..100 controls 3D tower height
  lastContactAt: number;
  draftFollowUp?: string;
};

export type Skill = {
  id: string;
  name: string;
  description: string;
  code: string;
  sampleInput: string;
  lastTestOutput: string;
  sandboxPassed: boolean;
  createdAt: number;
};

export type ActivityItem = {
  id: string;
  kind: 'call' | 'booking' | 'city' | 'skill' | 'control' | 'system';
  text: string;
  at: number;
};

export type CallMessage = {
  id: string;
  speaker: 'caller' | 'agent';
  text: string;
  heardByWhisper?: boolean;
  at: number;
};

export type Task = {
  id: string;
  title: string;
  done: boolean;
};

export type MemoryNote = {
  id: string;
  title: string;
  content: string;
  tags: string[];
  at: number;
};

export type Data = {
  settings: Settings;
  events: CalEvent[];
  clients: Client[];
  skills: Skill[];
  tasks: Task[];
  memories: MemoryNote[];
  activity: ActivityItem[];
  callMessages: CallMessage[];
  leadsThisMonth: number;
  reviewsCount: number;
};

export type ModelKind = 'brain' | 'voice' | 'ears';
export type ModelState = {
  kind: ModelKind;
  id: string;
  label: string;
  shortLabel: string;
  size: string;
  installed: boolean;
};

export type SystemMetrics = {
  cpuPct: number;
  memUsedGb: number;
  memTotalGb: number;
  memPct: number;
  cloudCalls: number;
  cloudBytes: number;
  platform: string;
};

export type PrepResult = {
  clientName: string;
  agendaPath: string;
  agendaText: string;
  launchedApps: string[];
  focusMinutes: number;
};

export const BRAINS: Record<BrainId, {label: string; shortLabel: string; uri: string; size: string}> = {
  'qwen2.5-7b': {
    label: 'Qwen 2.5 7B · video stack (16 GB RAM)',
    shortLabel: 'Qwen 2.5 7B',
    uri: 'hf:Qwen/Qwen2.5-7B-Instruct-GGUF:qwen2.5-7b-instruct-q4_k_m.gguf',
    size: '4.7 GB',
  },
  'qwen2.5-3b': {
    label: 'Qwen 2.5 3B · fast & smart (8 GB RAM)',
    shortLabel: 'Qwen 2.5 3B',
    uri: 'hf:Qwen/Qwen2.5-3B-Instruct-GGUF:qwen2.5-3b-instruct-q4_k_m.gguf',
    size: '2.1 GB',
  },
  'qwen3.5-2b': {
    label: 'Qwen 3.5 2B · lightweight',
    shortLabel: 'Qwen 3.5 2B',
    uri: 'hf:unsloth/Qwen3.5-2B-GGUF:Q4_K_M',
    size: '1.3 GB',
  },
  'qwen3.5-0.8b': {
    label: 'Qwen 3.5 0.8B · ultra-fast',
    shortLabel: 'Qwen 3.5 0.8B',
    uri: 'hf:unsloth/Qwen3.5-0.8B-GGUF:Q4_K_M',
    size: '0.5 GB',
  },
};

export const EARS: Record<EarsId, {label: string; shortLabel: string; repo: string; size: string}> = {
  tiny: {label: 'Whisper tiny.en · fastest', shortLabel: 'Whisper tiny.en', repo: 'Xenova/whisper-tiny.en', size: '40 MB'},
  base: {label: 'Whisper base.en · video stack', shortLabel: 'Whisper base.en', repo: 'Xenova/whisper-base.en', size: '75 MB'},
  small: {label: 'Whisper small.en · highest accuracy', shortLabel: 'Whisper small.en', repo: 'Xenova/whisper-small.en', size: '250 MB'},
};

export const VOICES = [
  ['bm_george', 'George · UK male (Jarvis style)'],
  ['am_adam', 'Adam · US male'],
  ['bf_emma', 'Emma · UK female'],
  ['af_alloy', 'Alloy · US female'],
  ['af_heart', 'Heart · US female'],
  ['af_bella', 'Bella · US female'],
] as const;

export const KOKORO_REPO = 'onnx-community/Kokoro-82M-v1.0-ONNX';
