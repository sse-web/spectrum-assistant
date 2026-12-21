import fs from 'node:fs';
import path from 'node:path';
import {BRAINS, type BrainId} from '../../shared/types.js';

export type Progress = (pct: number) => void;
const PERSONAS = {
  friendly: 'warm, cheerful and casual, like a close friend',
  professional: 'polite, precise and professional, like a good personal assistant',
  witty: 'playful with light humour, but still genuinely helpful',
};
const LENGTH = {short: 90, medium: 180, long: 360};

// Qwen3.5 through llama.cpp, running on this PC.
export class Brain {
  private llama: any;
  private model: any;
  private context: any;
  private session: any;
  private loaded = '';
  private systemKey = '';
  constructor(private dir: string) {}

  private index(): Record<string, string> {
    try { return JSON.parse(fs.readFileSync(path.join(this.dir, 'brains.json'), 'utf8')); } catch { return {}; }
  }
  installed(id: BrainId) {
    const p = this.index()[id];
    return !!p && fs.existsSync(p);
  }

  async download(id: BrainId, onProgress: Progress) {
    fs.mkdirSync(this.dir, {recursive: true});
    const {createModelDownloader} = await import('node-llama-cpp');
    const downloader = await createModelDownloader({
      modelUri: BRAINS[id].uri, dirPath: this.dir,
      onProgress: ({totalSize, downloadedSize}: {totalSize: number; downloadedSize: number}) => onProgress(Math.round((100 * downloadedSize) / Math.max(totalSize, 1))),
    });
    const file = await downloader.download();
    fs.writeFileSync(path.join(this.dir, 'brains.json'), JSON.stringify({...this.index(), [id]: file}));
  }

  async load(id: BrainId) {
    if (this.loaded === id && this.session) return;
    if (!this.installed(id)) throw new Error('The brain model is not downloaded yet.');
    const {getLlama} = await import('node-llama-cpp');
    this.llama ??= await getLlama();
    await this.context?.dispose();
    await this.model?.dispose();
    this.model = await this.llama.loadModel({modelPath: this.index()[id]});
    this.context = await this.model.createContext({contextSize: 4096});
    this.session = null;
    this.loaded = id;
  }

  private async makeSession(system: string) {
    const {LlamaChatSession} = await import('node-llama-cpp');
    this.session = new LlamaChatSession({contextSequence: this.context.getSequence(), systemPrompt: system});
    this.systemKey = system;
  }

  reset() {
    this.session?.resetChatHistory?.();
  }

  // Streams the reply. onText receives the whole reply so far, with any hidden "thinking" removed.
  async ask(opts: {text: string; id: BrainId; name: string; persona: keyof typeof PERSONAS; length: keyof typeof LENGTH; memory: string;
    signal: AbortSignal; onText: (reply: string) => void}) {
    await this.load(opts.id);
    const system =
      `You are Spectrum, a personal assistant who talks like a real person: ${PERSONAS[opts.persona]}. Use natural contractions and short sentences. ` +
      `You are talking to ${opts.name}. Reply in one or two short plain sentences unless asked for more. If you don't know, say so. Never claim you did an action. ` +
      `You run on the user's Windows PC and your answers never leave it. Now: ${new Date().toString()}.`;
    if (!this.session || system.slice(0, 200) !== this.systemKey.slice(0, 200)) await this.makeSession(system);
    let raw = '';
    const prompt = opts.memory ? `${opts.memory}\n\n${opts.text}` : opts.text;
    await this.session.prompt(prompt, {
      maxTokens: LENGTH[opts.length], temperature: 0.6, signal: opts.signal, stopOnAbortSignal: true,
      budgets: {thoughtTokens: 0},
      onTextChunk: (chunk: string) => {
        raw += chunk;
        opts.onText(clean(raw));
      },
    }).catch((e: Error) => { if (!opts.signal.aborted) throw e; });
    return clean(raw);
  }

  async dispose() {
    await this.context?.dispose();
    await this.model?.dispose();
  }
}

const clean = (s: string) => s.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').replace(/^\s+/, '');
