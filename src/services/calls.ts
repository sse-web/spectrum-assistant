import {NativeModules} from 'react-native';
import {isGranted} from './permissions';

type Contact = {name: string; number: string};
let cache: {at: number; list: Contact[]} | null = null;

const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);

function lev(a: string, b: string) {
  const d = Array.from({length: a.length + 1}, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return d[a.length][b.length];
}

// Speech recognition often spells names a little differently, so allow one wrong letter.
const same = (x: string, y: string) =>
  x === y || ((x.length >= 4 || y.length >= 4) && (x.startsWith(y) || y.startsWith(x) || lev(x, y) <= 1));

function score(query: string[], name: string) {
  const n = words(name);
  if (!n.length || !query.length) return 0;
  const hits = query.filter(q => n.some(w => same(q, w))).length;
  return hits / query.length - Math.max(0, n.length - query.length) * 0.05;
}

async function contacts(): Promise<Contact[]> {
  if (cache && Date.now() - cache.at < 60000) return cache.list;
  const list: Contact[] = await NativeModules.Contacts.all();
  cache = {at: Date.now(), list};
  return list;
}

export async function placeCall(target: string): Promise<string> {
  if (!(await isGranted('contacts'))) {
    return 'Calling needs Contacts and calling access. Open Settings, then Permissions, to allow it.';
  }
  try {
    const digits = target.replace(/[\s-]/g, '');
    if (/^\+?\d{6,15}$/.test(digits)) {
      await NativeModules.Contacts.call(digits);
      return `✓ Calling ${digits}.`;
    }
    const q = words(target.replace(/^(?:to|my|mr|mrs|ms|dr)\s+/i, ''));
    const ranked = (await contacts())
      .map(c => ({c, s: score(q, c.name)}))
      .filter(x => x.s >= 0.6)
      .sort((a, b) => b.s - a.s);
    if (!ranked.length) return `I couldn't find ${target} in your contacts.`;
    await NativeModules.Contacts.call(ranked[0].c.number);
    return `✓ Calling ${ranked[0].c.name}.`;
  } catch (e: any) {
    return `I couldn't place that call. ${e?.message ?? ''}`.trim();
  }
}
