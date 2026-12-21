import type {Client, MemoryNote} from '../../shared/types.js';

const STOP = new Set(
  'the and for you what who how can are was this that with have has not but your about from they them tell please would could should into over'.split(
    ' ',
  ),
);

function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter(w => w.length > 2 && !STOP.has(w));
}

function termFreq(tokens: string[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const t of tokens) m.set(t, (m.get(t) ?? 0) + 1);
  return m;
}

function cosine(a: Map<string, number>, b: Map<string, number>): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const [k, v] of a) {
    normA += v * v;
    const bv = b.get(k);
    if (bv) dot += v * bv;
  }
  for (const v of b.values()) normB += v * v;
  if (!normA || !normB) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export type RecallHit = {
  id: string;
  title: string;
  snippet: string;
  score: number;
};

// Local semantic Second Brain search (100% offline cosine similarity over notes & client records).
export function searchSecondBrain(query: string, memories: MemoryNote[], clients: Client[], limit = 4): RecallHit[] {
  const qVec = termFreq(tokenize(query));
  if (qVec.size === 0) return [];
  const docs: Array<{id: string; title: string; text: string}> = [
    ...memories.map(m => ({id: m.id, title: m.title, text: `${m.title} ${m.content} ${m.tags.join(' ')}`})),
    ...clients.map(c => ({
      id: c.id,
      title: `${c.company} (${c.name})`,
      text: `${c.name} ${c.company} ${c.service} ${c.notes.join(' ')}`,
    })),
  ];
  return docs
    .map(d => ({
      id: d.id,
      title: d.title,
      snippet: d.text.slice(0, 220),
      score: cosine(qVec, termFreq(tokenize(d.text))),
    }))
    .filter(h => h.score > 0.08)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
