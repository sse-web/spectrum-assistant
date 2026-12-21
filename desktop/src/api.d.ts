import type {Data, ModelState, PrepResult, Skill, SystemMetrics} from '../shared/types';

type Off = () => void;

export interface SpectrumBridge {
  isDesktop: boolean;
  data: {
    all(): Promise<Data>;
    set(key: string, value: unknown): Promise<boolean>;
  };
  ask(text: string, speak: boolean, heardByWhisper?: boolean): Promise<string>;
  stop(): Promise<void>;
  transcribe(samples: Float32Array): Promise<string>;
  models: {
    status(): Promise<ModelState[]>;
    download(kind: string, id: string): Promise<boolean>;
  };
  sys: {
    metrics(): Promise<SystemMetrics>;
  };
  city: {
    scan(): Promise<{quiet: any[]; topThree: any[]}>;
  };
  call: {
    book(hour: number, callerName: string, callerCompany: string): Promise<{ok: boolean; text: string}>;
  };
  skills: {
    create(instruction: string): Promise<Skill>;
    run(code: string, input: string): Promise<{ok: boolean; output: string; error?: string; durationMs: number}>;
  };
  control: {
    prep(clientId: string): Promise<PrepResult>;
    action(action: 'notepad' | 'calculator' | 'minimize-others' | 'open-folder'): Promise<string>;
  };
  memory: {
    search(query: string): Promise<Array<{id: string; title: string; snippet: string; score: number}>>;
  };
  resetDemo(): Promise<boolean>;
  on(channel: string, cb: (payload: any) => void): Off;
}

declare global {
  interface Window {
    spectrum: SpectrumBridge;
  }
}

export {};
