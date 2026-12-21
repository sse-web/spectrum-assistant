import type {Briefing, Data, ModelState} from '../shared/types';

type Off = () => void;
declare global {
  interface Window {
    spectrum: {
      data: {all(): Promise<Data>; set(key: string, value: unknown): Promise<boolean>};
      ask(text: string, speak: boolean): Promise<string>;
      stop(): Promise<void>;
      transcribe(samples: Float32Array): Promise<string>;
      models: {status(): Promise<ModelState[]>; download(kind: string, id: string): Promise<boolean>};
      calls: {dial(number: string, name: string): Promise<void>};
      import: {contacts(): Promise<number>; calendar(): Promise<number>};
      briefing(): Promise<Briefing>;
      wipe(): Promise<void>;
      setTheme(dark: boolean): Promise<void>;
      on(channel: string, cb: (payload: any) => void): Off;
    };
  }
}
export {};
