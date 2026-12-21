export type ThemeMode = 'system' | 'light' | 'dark';
export type BrainId = '0.8B' | '2B' | '4B';
export type EarsId = 'tiny' | 'base' | 'small';

export type Settings = {
  name: string; theme: ThemeMode; voice: string; speed: number; persona: 'friendly' | 'professional' | 'witty';
  length: 'short' | 'medium' | 'long'; brain: BrainId; ears: EarsId; speak: boolean; city: string; setupDone: boolean;
};
export const DEFAULT_SETTINGS: Settings = {
  name: 'User', theme: 'system', voice: 'af_alloy', speed: 1, persona: 'friendly', length: 'short',
  brain: '2B', ears: 'base', speak: true, city: '', setupDone: false,
};

export type Reminder = {id: string; title: string; at: number; daily?: boolean};
export type Task = {id: string; title: string; done: boolean};
export type Client = {id: string; name: string; notes: string[]; last: number};
export type Contact = {id: string; name: string; number: string; fav?: boolean};
export type CalEvent = {id: string; title: string; start: number; end: number; allDay?: boolean; source: 'local' | 'ics'};
export type CallLog = {id: string; name: string; number: string; at: number};
export type Turn = {id: string; said: string; response: string; at: number; quiet?: boolean; interrupted?: boolean};

export type Data = {
  settings: Settings; reminders: Reminder[]; tasks: Task[]; clients: Client[];
  contacts: Contact[]; events: CalEvent[]; calls: CallLog[]; turns: Turn[];
};
export type ModelKind = 'brain' | 'voice' | 'ears';
export type ModelState = {kind: ModelKind; id: string; label: string; size: string; installed: boolean; progress?: number};
export type Briefing = {weather: string | null; news: string[]};

export const BRAINS: Record<BrainId, {label: string; uri: string; size: string}> = {
  '0.8B': {label: 'Qwen3.5 0.8B · fastest', uri: 'hf:unsloth/Qwen3.5-0.8B-GGUF:Q4_K_M', size: '0.5 GB'},
  '2B': {label: 'Qwen3.5 2B · balanced', uri: 'hf:unsloth/Qwen3.5-2B-GGUF:Q4_K_M', size: '1.3 GB'},
  '4B': {label: 'Qwen3.5 4B · smartest', uri: 'hf:unsloth/Qwen3.5-4B-GGUF:Q4_K_M', size: '2.7 GB'},
};
export const EARS: Record<EarsId, {label: string; repo: string; size: string}> = {
  tiny: {label: 'Whisper tiny · fastest', repo: 'Xenova/whisper-tiny.en', size: '40 MB'},
  base: {label: 'Whisper base · balanced', repo: 'Xenova/whisper-base.en', size: '75 MB'},
  small: {label: 'Whisper small · most accurate', repo: 'Xenova/whisper-small.en', size: '250 MB'},
};
export const VOICES = [
  ['af_alloy', 'Alloy · US female'], ['af_heart', 'Heart · US female'], ['af_bella', 'Bella · US female'],
  ['am_adam', 'Adam · US male'], ['bf_emma', 'Emma · UK female'], ['bm_george', 'George · UK male'],
] as const;
export const KOKORO_REPO = 'onnx-community/Kokoro-82M-v1.0-ONNX';
