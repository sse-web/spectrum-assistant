import {app, BrowserWindow, globalShortcut, ipcMain, Menu, nativeImage, session, shell, Tray} from 'electron';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {Brain} from './ai/brain.js';
import {Ears} from './ai/ears.js';
import {Voice} from './ai/voice.js';
import {bookTomorrowSlot, logActivity, runAgentCommand, scanQuietClientsAndDraft} from './core/commands.js';
import {searchSecondBrain} from './core/memory.js';
import {readSystemMetrics, runCallPrepOnDesktop, runQuickOsAction} from './core/osControl.js';
import {
  buildSeedActivity,
  buildSeedCallMessages,
  buildSeedClients,
  buildSeedEvents,
  buildSeedMemories,
  buildSeedSkills,
  buildSeedTasks,
} from './core/seed.js';
import {buildValidatedSkill, runSkillInSandbox} from './core/skills.js';
import {Store} from './core/store.js';
import {uid} from './core/time.js';
import {
  BRAINS,
  DEFAULT_SETTINGS,
  EARS,
  type BrainId,
  type CalEvent,
  type CallMessage,
  type Client,
  type Data,
  type EarsId,
  type MemoryNote,
  type ModelState,
  type Settings,
  type Skill,
} from '../shared/types.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const HOTKEY = 'Control+Shift+Space';

app.setAppUserModelId('sse.world.spectrum.agentos');
if (!app.requestSingleInstanceLock()) app.quit();

let win: BrowserWindow | null = null;
let tray: Tray | null = null;
let store: Store;
let brain: Brain;
let voice: Voice;
let ears: Ears;
let current: {id: string; abort: AbortController} | null = null;

const send = (channel: string, payload?: unknown) => win?.webContents.send(channel, payload);
const settings = (): Settings => ({...DEFAULT_SETTINGS, ...store.get<Partial<Settings>>('settings', {})});
const prepDir = () => path.join(app.getPath('userData'), 'agendas');
const modelsDir = () => path.join(app.getPath('userData'), 'models');

function ensureSeeded() {
  if (store.get<boolean>('seeded_v2', false)) return;
  store.set('events', buildSeedEvents());
  store.set('clients', buildSeedClients());
  store.set('skills', buildSeedSkills());
  store.set('tasks', buildSeedTasks());
  store.set('memories', buildSeedMemories());
  store.set('activity', buildSeedActivity());
  store.set('callMessages', buildSeedCallMessages());
  store.set('seeded_v2', true);
}

const allData = (): Data => ({
  settings: settings(),
  events: store.get('events', []),
  clients: store.get('clients', []),
  skills: store.get('skills', []),
  tasks: store.get('tasks', []),
  memories: store.get('memories', []),
  activity: store.get('activity', []),
  callMessages: store.get('callMessages', []),
  leadsThisMonth: 1045,
  reviewsCount: 142,
});

function modelStates(): ModelState[] {
  return [
    ...(Object.keys(BRAINS) as BrainId[]).map(id => ({
      kind: 'brain' as const,
      id,
      label: BRAINS[id].label,
      shortLabel: BRAINS[id].shortLabel,
      size: BRAINS[id].size,
      installed: brain.installed(id),
    })),
    {kind: 'voice', id: 'kokoro', label: 'Kokoro-82M · ONNX Voice', shortLabel: 'Kokoro', size: '90 MB', installed: voice.installed},
    ...(Object.keys(EARS) as EarsId[]).map(id => ({
      kind: 'ears' as const,
      id,
      label: EARS[id].label,
      shortLabel: EARS[id].shortLabel,
      size: EARS[id].size,
      installed: ears.installed(id),
    })),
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

async function ask(text: string, speak: boolean, heardByWhisper = false) {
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

  // Append caller/user utterance to live transcript immediately
  const existingMsgs = store.get<CallMessage[]>('callMessages', []);
  store.set('callMessages', [
    ...existingMsgs,
    {id: uid(), speaker: 'caller', text, heardByWhisper, at: Date.now()},
  ].slice(-80));
  send('data:changed');

  (async () => {
    let response = '';
    try {
      const cmd = await runAgentCommand(text, {
        store,
        prepDir: prepDir(),
        synthesizeSkillCode: inst => brain.generateSkillCode(s.brain, inst),
      });

      if (cmd) {
        response = cmd.text;
        send('ask:text', {id, text: response});
        if (cmd.switchTab) send('ui:tab', cmd.switchTab);
        if (cmd.focusMinutes) send('ui:focus', {minutes: cmd.focusMinutes, label: cmd.prepResult?.clientName ?? 'Focus Session'});
        if (cmd.prepResult) send('ui:prep', cmd.prepResult);
        say(response);
      } else if (brain.installed(s.brain)) {
        const hits = searchSecondBrain(text, store.get<MemoryNote[]>('memories', []), store.get<Client[]>('clients', []));
        const memText = hits.length
          ? `Relevant Second Brain notes:\n${hits.map(h => `- ${h.title}: ${h.snippet}`).join('\n')}`
          : '';
        let done = 0;
        let first = true;
        const words = (x: string) => x.trim().split(/\s+/).length;
        response = await brain.ask({
          text,
          id: s.brain,
          name: s.name,
          officeName: s.officeName,
          persona: s.persona,
          length: s.length,
          memory: memText,
          signal: abort.signal,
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
      } else {
        response =
          'Local Qwen model is not downloaded yet—open Models in the top bar to download it (no Ollama needed). You can still test booking slots, Client City, Self-Writing Skills, Command Center, and PC Control right now!';
        send('ask:text', {id, text: response});
      }

      const msgs = store.get<CallMessage[]>('callMessages', []);
      store.set('callMessages', [
        ...msgs,
        {id: uid(), speaker: 'agent', text: response, at: Date.now()},
      ].slice(-80));
      send('ask:done', {id, text: response});
      send('data:changed');
      if (!abort.signal.aborted) {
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

function createWindow() {
  win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1120,
    minHeight: 700,
    show: false,
    backgroundColor: '#050911',
    titleBarStyle: 'hidden',
    titleBarOverlay: {color: '#070d18', symbolColor: '#8ba2bf', height: 42},
    webPreferences: {
      preload: path.join(here, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      autoplayPolicy: 'no-user-gesture-required',
    },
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
  const dataDir = path.join(app.getPath('userData'), 'agent-os-data');
  store = new Store(dataDir);
  ensureSeeded();
  brain = new Brain(modelsDir());
  voice = new Voice(modelsDir());
  ears = new Ears(modelsDir());

  session.defaultSession.setPermissionRequestHandler((_wc, permission, cb) => cb(permission === 'media'));
  createWindow();

  const icon = nativeImage.createFromPath(path.join(app.getAppPath(), 'build/icon.png')).resize({width: 18, height: 18});
  tray = new Tray(icon);
  tray.setToolTip('Spectrum Agent OS');
  tray.setContextMenu(
    Menu.buildFromTemplate([
      {label: 'Open Spectrum Agent OS', click: showWindow},
      {label: `Talk (${HOTKEY.replace('Control', 'Ctrl')})`, click: () => {showWindow(); send('hotkey:talk');}},
      {type: 'separator'},
      {label: 'Quit', click: () => {(app as any).quitting = true; app.quit();}},
    ]),
  );
  tray.on('click', showWindow);
  globalShortcut.register(HOTKEY, () => {
    showWindow();
    send('hotkey:talk');
  });

  // Live CPU & RAM telemetry push every 2 seconds
  setInterval(() => {
    if (win && !win.isDestroyed()) send('sys:metrics', readSystemMetrics());
  }, 2000);

  const COLLECTIONS = new Set(['settings', 'events', 'clients', 'skills', 'tasks', 'memories', 'activity', 'callMessages']);
  ipcMain.handle('data:all', () => allData());
  ipcMain.handle('data:set', (_e, key: string, value: unknown) => {
    if (!COLLECTIONS.has(key)) return false;
    store.set(key, value);
    send('data:changed');
    return true;
  });
  ipcMain.handle('ask', (_e, text: string, speak: boolean, heardByWhisper = false) => ask(text, speak, heardByWhisper));
  ipcMain.handle('ask:stop', () => {
    current?.abort.abort();
    voice.stop();
  });
  ipcMain.handle('stt:transcribe', (_e, samples: Float32Array) => ears.transcribe(samples, settings().ears));
  ipcMain.handle('models:status', () => modelStates());
  ipcMain.handle('models:download', (_e, kind: string, id: string) => {
    downloadModel(kind, id);
    return true;
  });
  ipcMain.handle('sys:metrics', () => readSystemMetrics());
  ipcMain.handle('city:scan', () => {
    const res = scanQuietClientsAndDraft(store);
    send('data:changed');
    return res;
  });
  ipcMain.handle('call:book', (_e, hour: number, callerName: string, callerCompany: string) => {
    const res = bookTomorrowSlot(store, hour, callerName, callerCompany);
    send('data:changed');
    return res;
  });
  ipcMain.handle('skills:create', async (_e, instruction: string) => {
    const s = settings();
    const llmCode = await brain.generateSkillCode(s.brain, instruction).catch(() => null);
    const skill = buildValidatedSkill(instruction, llmCode);
    const list = store.get<Skill[]>('skills', []);
    store.set('skills', [skill, ...list]);
    logActivity(store, 'skill', `Wrote & sandbox-tested skill: ${skill.name}`);
    send('data:changed');
    return skill;
  });
  ipcMain.handle('skills:run', (_e, code: string, input: string) => runSkillInSandbox(code, input));
  ipcMain.handle('control:prep', (_e, clientId: string) => {
    const clients = store.get<Client[]>('clients', []);
    const client = clients.find(c => c.id === clientId) ?? clients[0];
    const res = runCallPrepOnDesktop(prepDir(), client, store.get<CalEvent[]>('events', []), store.get<MemoryNote[]>('memories', []), true);
    logActivity(store, 'control', `Prepared Windows workspace for ${client.company}`);
    send('data:changed');
    return res;
  });
  ipcMain.handle('control:action', (_e, action: 'notepad' | 'calculator' | 'minimize-others' | 'open-folder') => {
    const msg = runQuickOsAction(action, dataDir);
    logActivity(store, 'control', msg);
    send('data:changed');
    return msg;
  });
  ipcMain.handle('memory:search', (_e, query: string) =>
    searchSecondBrain(query, store.get<MemoryNote[]>('memories', []), store.get<Client[]>('clients', [])),
  );
  ipcMain.handle('reset:demo', () => {
    store.remove('seeded_v2');
    ensureSeeded();
    send('data:changed');
    return true;
  });

  app.on('activate', showWindow);
});

app.on('second-instance', showWindow);
app.on('before-quit', () => {(app as any).quitting = true;});
app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => {/* stay in tray */});
