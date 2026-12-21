import fs from 'node:fs';
import path from 'node:path';
import {BRAINS, type BrainId} from '../../shared/types.js';

export type Progress = (pct: number) => void;

const PERSONAS = {
  friendly: 'warm, cheerful, and conversational',
  professional: 'polite, crisp, and capable like an executive AI receptionist and assistant',
  witty: 'sharp with subtle dry wit, while staying concise and helpful',
};

const LENGTH = {short: 120, medium: 240, long: 480};

// Runs Qwen locally via node-llama-cpp (embedded llama.cpp — no Ollama required).
export class Brain {
  private llama: any;
  private model: any;
  private context: any;
  private session: any;
  private loaded = '';
  private systemKey = '';

  constructor(private dir: string) {}

  private index(): Record<string, string> {
    try {
      return JSON.parse(fs.readFileSync(path.join(this.dir, 'brains.json'), 'utf8'));
    } catch {
      return {};
    }
  }

  installed(id: BrainId) {
    const p = this.index()[id];
    return !!p && fs.existsSync(p);
  }

  async download(id: BrainId, onProgress: Progress) {
    fs.mkdirSync(this.dir, {recursive: true});
    const {createModelDownloader} = await import('node-llama-cpp');
    const downloader = await createModelDownloader({
      modelUri: BRAINS[id].uri,
      dirPath: this.dir,
      onProgress: ({totalSize, downloadedSize}: {totalSize: number; downloadedSize: number}) =>
        onProgress(Math.round((100 * downloadedSize) / Math.max(totalSize, 1))),
    });
    const file = await downloader.download();
    fs.writeFileSync(path.join(this.dir, 'brains.json'), JSON.stringify({...this.index(), [id]: file}));
  }

  async load(id: BrainId) {
    if (this.loaded === id && this.session) return;
    if (!this.installed(id)) throw new Error('Brain model is not downloaded yet. Open Models to install it.');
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
    this.session = new LlamaChatSession({
      contextSequence: this.context.getSequence(),
      systemPrompt: system,
    });
    this.systemKey = system;
  }

  reset() {
    this.session?.resetChatHistory?.();
  }

  async ask(opts: {
    text: string;
    id: BrainId;
    name: string;
    officeName: string;
    persona: keyof typeof PERSONAS;
    length: keyof typeof LENGTH;
    memory: string;
    signal: AbortSignal;
    onText: (reply: string) => void;
  }) {
    await this.load(opts.id);
    const system =
      `You are Spectrum, an offline desktop AI assistant for ${opts.officeName} (${opts.name}). ` +
      `Style: ${PERSONAS[opts.persona]}. Use natural contractions and concise sentences. ` +
      `You run 100% locally on the user's PC with zero cloud calls. ` +
      `When acting as receptionist, check the provided calendar slots and only offer free times. Now: ${new Date().toString()}.`;

    if (!this.session || system.slice(0, 200) !== this.systemKey.slice(0, 200)) {
      await this.makeSession(system);
    }

    let raw = '';
    const prompt = opts.memory ? `${opts.memory}\n\nUser: ${opts.text}` : opts.text;
    await this.session
      .prompt(prompt, {
        maxTokens: LENGTH[opts.length],
        temperature: 0.6,
        signal: opts.signal,
        stopOnAbortSignal: true,
        budgets: {thoughtTokens: 0},
        onTextChunk: (chunk: string) => {
          raw += chunk;
          opts.onText(clean(raw));
        },
      })
      .catch((e: Error) => {
        if (!opts.signal.aborted) throw e;
      });
    return clean(raw);
  }

  async generateSkillCode(id: BrainId, instruction: string): Promise<string | null> {
    if (!this.installed(id)) return null;
    await this.load(id);
    const {LlamaChatSession} = await import('node-llama-cpp');
    const temp = new LlamaChatSession({
      contextSequence: this.context.getSequence(),
      systemPrompt:
        'You write concise, pure JavaScript functions. Return ONLY JavaScript code defining `function run(input) { ... }` with no markdown fences and no external imports.',
    });
    const out: string = await temp.prompt(
      `Write a pure JavaScript function run(input) for this skill: ${instruction}. Return a helpful string.`,
      {maxTokens: 320, temperature: 0.3},
    );
    return clean(out).replace(/^```[a-z]*\n?/i, '').replace(/```$/g, '').trim();
  }

  async dispose() {
    await this.context?.dispose();
    await this.model?.dispose();
  }
}

const clean = (s: string) => s.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').replace(/^\s+/, '');
