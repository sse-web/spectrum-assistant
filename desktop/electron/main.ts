import {app, BrowserWindow, dialog, globalShortcut, ipcMain, Menu, nativeImage, Notification, session, shell, Tray} from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {Brain} from './ai/brain.js';
import {Ears} from './ai/ears.js';
import {Voice} from './ai/voice.js';
import {runCommand, type Ctx} from './core/commands.js';
import {parseCsv, parseIcs, parseVcf} from './core/import.js';
import {Store} from './core/store.js';
import {uid} from './core/time.js';
import {fetchHeadlines, fetchWeather} from './core/web.js';
import {BRAINS, DEFAULT_SETTINGS, EARS, type BrainId, type CalEvent, type CallLog, type Contact, type Data, type EarsId, type ModelState, type Reminder, type Settings, type Turn} from '../shared/types.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const HOTKEY = 'Control+Shift+Space';
app.setAppUserModelId('sse.world.spectrum.desktop');
if (!app.requestSingleInstanceLock()) app.quit();

let win: BrowserWindow | null = null;
let tray: Tray | null = null;
let store: Store;
let brain: Brain, voice: Voice, ears: Ears;
const state = {pendingReset: false};
let current: {id: string; abort: AbortController} | null = null;

const send = (channel: string, payload?: unknown) => win?.webContents.send(channel, payload);
const settings = () => ({...DEFAULT_SETTINGS, ...store.get<Partial<Settings>>('settings', {})});
const COLLECTIONS = ['settings', 'reminders', 'tasks', 'clients', 'contacts', 'events', 'calls', 'turns'] as const;
const allData = (): Data => ({
  settings: settings(), reminders: store.get('reminders', []), tasks: store.get('tasks', []), clients: store.get('clients', []),
  contacts: store.get('contacts', []), events: store.get('events', []), calls: store.get('calls', []), turns: store.get('turns', []).slice(-200),
});

// ---- the assistant: quick commands first, then the Qwen brain, with Kokoro speaking as the words arrive
const ctx: Ctx = {
  get store() { return store; },
  openExternal: url => shell.openExternal(url),
  headlines: said => fetchHeadlines(said),
  weather: city => fetchWeather(city),
  wipe: () => wipeEverything(),
  state,
};

const STOP = new Set('the and for you what who how can are was this that with have has not but your about from they them tell please would could should'.split(' '));
const bag = (s: string) => new Set((s.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter(w => w.length > 2 && !STOP.has(w)));
function recall(query: string) {
  const facts = store.get<string[]>('memory', []).slice(-10);
  const q = bag(query);
  const hits = store.get<Turn[]>('turns', []).slice(0, -2)
    .map((t, i) => ({t, i, score: [...bag(`${t.said} ${t.response}`)].filter(w => q.has(w)).length}))
    .filter(h => h.score >= 2).sort((a, b) => b.score - a.score || b.i - a.i).slice(0, 3);
  let out = '';
  if (facts.length) out += `Facts about the user: ${facts.join('; ')}. `;
  if (hits.length) out += `Related past chats: ${hits.map(h => `"${h.t.said}" -> "${h.t.response.slice(0, 160)}"`).join(' | ')}.`;
  return out;
}

async function ask(text: string, speak: boolean) {
  current?.abort.abort();
  voice.stop();
  const id = uid();
  const abort = new AbortController();
  current = {id, abort};
  const s = settings();
  const wantVoice = speak && s.speak && voice.installed;
  let lastSpeak: Promise<void> = Promise.resolve();
  const say = (t: string) => {
    if (wantVoice && t.trim() && !abort.signal.aborted) {
      lastSpeak = voice.speak(t.trim(), s.voice, s.speed, (samples, rate) => send('tts:chunk', {id, samples, rate}));
    }
  };

  (async () => {
    let response = '';
    let quiet = false;
    try {
      const cmd = await runCommand(text, ctx);
      if (cmd) {
        response = cmd.text;
        quiet = !!cmd.quiet;
        send('ask:text', {id, text: response});
        if (!quiet) say(response);
        send('data:changed');
      } else {
        if (!brain.installed(s.brain)) throw new Error('The brain model is not downloaded yet. Open Settings → Models.');
        let done = 0;
        let first = true;
        const words = (x: string) => x.trim().split(/\s+/).length;
        response = await brain.ask({
          text, id: s.brain, name: s.name, persona: s.persona, length: s.length, memory: recall(text), signal: abort.signal,
          onText: reply => {
            send('ask:text', {id, text: reply});
            const rest = reply.slice(done);
            const m = rest.match(/^([\s\S]+?[.!?,;:])\s/);
            if (m && words(m[1]) >= (first ? 3 : 4)) {
              say(m[1]);
              done += m[0].length;
              first = false;
            } else if (/\s$/.test(rest) && words(rest) >= (first ? 7 : 14)) {
              say(rest);
              done = reply.length;
              first = false;
            }
          },
        });
        if (!abort.signal.aborted) say(response.slice(done));
      }
      const interrupted = abort.signal.aborted;
      const turn: Turn = {id, said: text, response: interrupted ? `${response.trim()} …` : response, at: Date.now(), quiet, interrupted};
      store.set('turns', [...store.get<Turn[]>('turns', []), turn].slice(-500));
      send('ask:done', {id, turn});
      send('data:changed');
      if (!interrupted) {
        await lastSpeak;
        send('tts:end', {id});
      }
    } catch (e: any) {
      send('ask:error', {id, message: e?.message ?? String(e)});
    } finally {
      if (current?.id === id) current = null;
    }
  })();
  return id;
}

function wipeEverything() {
  ['reminders', 'tasks', 'clients', 'contacts', 'events', 'calls', 'turns', 'memory'].forEach(k => store.remove(k));
  const personas = ['friendly', 'professional', 'witty'] as const;
  store.set('settings', {...settings(), name: 'User', persona: personas[Math.floor(Math.random() * 3)], setupDone: true});
  brain.reset();
  send('data:changed');
}

// ---- reminders: a toast and a spoken note when one is due
function tickReminders() {
  const list = store.get<Reminder[]>('reminders', []);
  const now = Date.now();
  const due = list.filter(r => r.at <= now);
  if (!due.length) return;
  const left = list.filter(r => r.at > now).concat(due.filter(r => r.daily).map(r => {
    let at = r.at;
    while (at <= now) at += 86400000;
    return {...r, at};
  }));
  store.set('reminders', left);
  for (const r of due) {
    new Notification({title: 'Spectrum reminder', body: r.title}).show();
    send('reminder:fired', r);
  }
  send('data:changed');
}

// ---- models
const modelsDir = () => path.join(app.getPath('userData'), 'models');
function modelStates(): ModelState[] {
  return [
    ...(Object.keys(BRAINS) as BrainId[]).map(id => ({kind: 'brain' as const, id, label: BRAINS[id].label, size: BRAINS[id].size, installed: brain.installed(id)})),
    {kind: 'voice', id: 'kokoro', label: 'Kokoro voice · 82M', size: '90 MB', installed: voice.installed},
    ...(Object.keys(EARS) as EarsId[]).map(id => ({kind: 'ears' as const, id, label: EARS[id].label, size: EARS[id].size, installed: ears.installed(id)})),
  ];
}
async function downloadModel(kind: string, id: string) {
  const progress = (pct: number) => send('models:progress', {kind, id, pct});
  try {
    if (kind === 'brain') await brain.download(id as BrainId, progress);
    else if (kind === 'voice') await voice.download(progress);
    else await ears.download(id as EarsId, progress);
    send('models:done', {kind, id});
  } catch (e: any) {
    send('models:done', {kind, id, error: e?.message ?? String(e)});
  }
}

// ---- window
function createWindow() {
  win = new BrowserWindow({
    width: 1380, height: 860, minWidth: 1100, minHeight: 680, show: false, backgroundColor: '#070a14',
    titleBarStyle: 'hidden', titleBarOverlay: {color: '#0b0f1f', symbolColor: '#9aa4c0', height: 44},
    webPreferences: {preload: path.join(here, 'preload.cjs'), contextIsolation: true, sandbox: true, autoplayPolicy: 'no-user-gesture-required'},
  });
  win.once('ready-to-show', () => win?.show());
  win.webContents.setWindowOpenHandler(({url}) => {
    shell.openExternal(url);
    return {action: 'deny'};
  });
  const dev = process.env.VITE_DEV_SERVER_URL;
  if (dev) win.loadURL(dev);
  else win.loadFile(path.join(here, '../dist/index.html'));
  win.on('close', e => {
    if (!(app as any).quitting) {
      e.preventDefault();
      win?.hide();
    }
  });
}
const showWindow = () => {
  if (!win) return createWindow();
  win.show();
  win.focus();
};

app.whenReady().then(() => {
  const data = app.getPath('userData');
  store = new Store(path.join(data, 'data'));
  brain = new Brain(modelsDir());
  voice = new Voice(modelsDir());
  ears = new Ears(modelsDir());

  session.defaultSession.setPermissionRequestHandler((_wc, permission, cb) => cb(permission === 'media'));
  createWindow();

  const icon = nativeImage.createFromPath(path.join(app.getAppPath(), 'build/icon.png')).resize({width: 18, height: 18});
  tray = new Tray(icon);
  tray.setToolTip('Spectrum');
  tray.setContextMenu(Menu.buildFromTemplate([
    {label: 'Open Spectrum', click: showWindow},
    {label: `Talk (${HOTKEY.replace('Control', 'Ctrl')})`, click: () => { showWindow(); send('hotkey:talk'); }},
    {type: 'separator'},
    {label: 'Quit', click: () => { (app as any).quitting = true; app.quit(); }},
  ]));
  tray.on('click', showWindow);
  globalShortcut.register(HOTKEY, () => { showWindow(); send('hotkey:talk'); });
  setInterval(tickReminders, 10000);

  ipcMain.handle('data:all', () => allData());
  ipcMain.handle('data:set', (_e, key: string, value: unknown) => {
    if (!(COLLECTIONS as readonly string[]).includes(key)) return false;
    store.set(key, value);
    return true;
  });
  ipcMain.handle('ask', (_e, text: string, speak: boolean) => ask(text, speak));
  ipcMain.handle('ask:stop', () => { current?.abort.abort(); voice.stop(); });
  ipcMain.handle('stt:transcribe', (_e, samples: Float32Array) => ears.transcribe(samples, settings().ears));
  ipcMain.handle('models:status', () => modelStates());
  ipcMain.handle('models:download', (_e, kind: string, id: string) => { downloadModel(kind, id); return true; });
  ipcMain.handle('calls:dial', async (_e, number: string, name: string) => {
    await shell.openExternal(`tel:${number}`);
    store.set('calls', [{id: uid(), name, number, at: Date.now()} as CallLog, ...store.get<CallLog[]>('calls', [])].slice(0, 100));
    send('data:changed');
  });
  ipcMain.handle('import:contacts', async () => {
    const pick = await dialog.showOpenDialog(win!, {title: 'Import contacts', filters: [{name: 'Contacts', extensions: ['vcf', 'csv']}], properties: ['openFile']});
    if (pick.canceled) return 0;
    const text = fs.readFileSync(pick.filePaths[0], 'utf8');
    const found = pick.filePaths[0].toLowerCase().endsWith('.csv') ? parseCsv(text) : parseVcf(text);
    const have = store.get<Contact[]>('contacts', []);
    const fresh = found.filter(c => !have.some(h => h.number === c.number)).map(c => ({...c, id: uid()}));
    store.set('contacts', [...have, ...fresh].sort((a, b) => a.name.localeCompare(b.name)));
    send('data:changed');
    return fresh.length;
  });
  ipcMain.handle('import:calendar', async () => {
    const pick = await dialog.showOpenDialog(win!, {title: 'Import calendar', filters: [{name: 'Calendar', extensions: ['ics']}], properties: ['openFile']});
    if (pick.canceled) return 0;
    const found = parseIcs(fs.readFileSync(pick.filePaths[0], 'utf8'));
    store.set('events', [...store.get<CalEvent[]>('events', []), ...found]);
    send('data:changed');
    return found.length;
  });
  ipcMain.handle('briefing', async () => ({weather: await fetchWeather(settings().city), news: (await fetchHeadlines('', 3)).items}));
  ipcMain.handle('wipe', () => wipeEverything());
  ipcMain.handle('theme', (_e, dark: boolean) => {
    win?.setTitleBarOverlay?.({color: dark ? '#0b0f1f' : '#eef1ff', symbolColor: dark ? '#9aa4c0' : '#566080'});
  });
  app.on('activate', showWindow);
});
app.on('second-instance', showWindow);
app.on('before-quit', () => { (app as any).quitting = true; });
app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => { /* stay in the tray */ });
