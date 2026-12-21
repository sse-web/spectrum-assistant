import fs from 'node:fs';
import path from 'node:path';

// Tiny JSON-file store: one file per collection in the app's data folder.
export class Store {
  private cache = new Map<string, unknown>();
  constructor(private dir: string) {
    fs.mkdirSync(dir, {recursive: true});
  }
  private file(key: string) {
    return path.join(this.dir, `${key}.json`);
  }
  get<T>(key: string, fallback: T): T {
    if (!this.cache.has(key)) {
      try {
        this.cache.set(key, JSON.parse(fs.readFileSync(this.file(key), 'utf8')));
      } catch {
        return structuredClone(fallback);
      }
    }
    return structuredClone(this.cache.get(key) as T);
  }
  set<T>(key: string, value: T) {
    this.cache.set(key, structuredClone(value));
    const f = this.file(key);
    fs.writeFileSync(`${f}.tmp`, JSON.stringify(value));
    fs.renameSync(`${f}.tmp`, f);
  }
  remove(key: string) {
    this.cache.delete(key);
    try { fs.unlinkSync(this.file(key)); } catch { /* already gone */ }
  }
}
