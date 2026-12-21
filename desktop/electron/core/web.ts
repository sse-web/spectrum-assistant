// Live information without any key: headlines from a news feed and weather from Open-Meteo.
const decode = (s: string) =>
  s.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&amp;/g, '&').trim();

export function parseHeadlines(xml: string, max = 4): string[] {
  const out: string[] = [];
  for (const m of xml.matchAll(/<item>[\s\S]*?<title>([\s\S]*?)<\/title>/g)) {
    const t = decode(m[1]).replace(/\s+-\s+[^-]+$/, '').replace(/[.!?]+$/, '').trim();
    if (t && !out.includes(t)) out.push(t);
    if (out.length >= max) break;
  }
  return out;
}

async function get(url: string, ms = 7000): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, {signal: ctrl.signal});
  } finally {
    clearTimeout(timer);
  }
}

const FILLER = /\b(what'?s?|what is|tell me|give me|show me|read|the|latest|top|today'?s?|today|any|some|news|headlines?|about|on|for|me|please|is|are|there|new|in|from|going on)\b/gi;

export async function fetchHeadlines(said = '', max = 4): Promise<{topic: string; items: string[]}> {
  const topic = said.replace(FILLER, ' ').replace(/[^\w\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const url = topic
    ? `https://news.google.com/rss/search?q=${encodeURIComponent(topic)}&hl=en-IN&gl=IN&ceid=IN:en`
    : 'https://news.google.com/rss?hl=en-IN&gl=IN&ceid=IN:en';
  try {
    return {topic, items: parseHeadlines(await (await get(url)).text(), max)};
  } catch {
    return {topic, items: []};
  }
}

const WMO: Record<number, string> = {0: 'clear', 1: 'mostly clear', 2: 'partly cloudy', 3: 'cloudy', 45: 'foggy', 48: 'foggy', 51: 'drizzly', 53: 'drizzly',
  55: 'drizzly', 61: 'rainy', 63: 'rainy', 65: 'heavy rain', 71: 'snowy', 73: 'snowy', 75: 'heavy snow', 80: 'showery', 81: 'showery', 82: 'stormy showers', 95: 'thunderstorms'};

export async function fetchWeather(city: string): Promise<string | null> {
  if (!city) return null;
  try {
    const geo = await (await get(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`)).json() as any;
    const p = geo.results?.[0];
    if (!p) return null;
    const w = await (await get(`https://api.open-meteo.com/v1/forecast?latitude=${p.latitude}&longitude=${p.longitude}&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=1`)).json() as any;
    const now = Math.round(w.current.temperature_2m);
    const rain = w.daily.precipitation_probability_max?.[0];
    return `It's ${now} degrees and ${WMO[w.current.weather_code] ?? 'fine'} in ${p.name}. Today ranges from ${Math.round(w.daily.temperature_2m_min[0])} to ${Math.round(w.daily.temperature_2m_max[0])}${rain != null ? `, with a ${rain} percent chance of rain` : ''}.`;
  } catch {
    return null;
  }
}
