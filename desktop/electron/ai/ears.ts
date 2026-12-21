import fs from 'node:fs';
import path from 'node:path';
import {EARS, type EarsId} from '../../shared/types.js';

export type Progress = (pct: number) => void;

// Local Whisper speech-to-text running via ONNX (@huggingface/transformers).
export class Ears {
  private asr: any;
  private loaded = '';

  constructor(private dir: string) {}

  private flag(id: EarsId) {
    return path.join(this.dir, `.whisper-${id}`);
  }

  installed(id: EarsId) {
    return fs.existsSync(this.flag(id));
  }

  private async init(id: EarsId, onProgress?: Progress) {
    if (this.asr && this.loaded === id) return this.asr;
    const {pipeline, env} = await import('@huggingface/transformers');
    env.cacheDir = path.join(this.dir, 'hf');
    const files = new Map<string, {loaded: number; total: number}>();
    this.asr = await pipeline('automatic-speech-recognition', EARS[id].repo, {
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
    } as any);
    this.loaded = id;
    fs.mkdirSync(this.dir, {recursive: true});
    fs.writeFileSync(this.flag(id), '1');
    return this.asr;
  }

  async download(id: EarsId, onProgress: Progress) {
    await this.init(id, onProgress);
  }

  async transcribe(samples: Float32Array, id: EarsId): Promise<string> {
    if (samples.length < 4000) return '';
    const asr = await this.init(id);
    const out = await asr(samples, {chunk_length_s: 30});
    return String((out as any).text ?? '')
      .replace(/\[[A-Z_ ]+\]|\([a-z ]+\)/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }
}
