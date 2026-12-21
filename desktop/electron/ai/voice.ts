import fs from 'node:fs';
import path from 'node:path';
import {KOKORO_REPO} from '../../shared/types.js';

export type Progress = (pct: number) => void;

// Local Kokoro-82M text-to-speech running via ONNX (kokoro-js).
export class Voice {
  private tts: any;
  private epoch = 0;
  private busy: Promise<unknown> = Promise.resolve();

  constructor(private dir: string) {}

  get installed() {
    return fs.existsSync(path.join(this.dir, '.kokoro-ready'));
  }

  private async init(onProgress?: Progress) {
    if (this.tts) return this.tts;
    const {env} = await import('@huggingface/transformers');
    env.cacheDir = path.join(this.dir, 'hf');
    const {KokoroTTS} = await import('kokoro-js');
    const files = new Map<string, {loaded: number; total: number}>();
    this.tts = await KokoroTTS.from_pretrained(KOKORO_REPO, {
      dtype: 'q8',
      device: 'cpu',
      progress_callback: (p: any) => {
        if (p.status === 'progress' && p.total) {
          files.set(p.file, {loaded: p.loaded, total: p.total});
          const all = [...files.values()];
          onProgress?.(
            Math.round(
              (100 * all.reduce((a, f) => a + f.loaded, 0)) / Math.max(1, all.reduce((a, f) => a + f.total, 0)),
            ),
          );
        }
      },
    });
    fs.mkdirSync(this.dir, {recursive: true});
    fs.writeFileSync(path.join(this.dir, '.kokoro-ready'), '1');
    return this.tts;
  }

  async download(onProgress: Progress) {
    await this.init(onProgress);
  }

  stop() {
    this.epoch++;
  }

  speak(
    text: string,
    voice: string,
    speed: number,
    onChunk: (samples: Float32Array, rate: number) => void,
  ): Promise<void> {
    const mine = this.epoch;
    this.busy = this.busy
      .then(async () => {
        if (mine !== this.epoch || !text.trim()) return;
        const tts = await this.init();
        for (const part of text.split(/(?<=[.!?,;:])\s+/)) {
          if (mine !== this.epoch) return;
          if (!part.trim()) continue;
          const audio = await tts.generate(part, {voice, speed});
          if (mine === this.epoch) onChunk(audio.audio as Float32Array, audio.sampling_rate as number);
        }
      })
      .catch(() => {});
    return this.busy as Promise<void>;
  }
}
