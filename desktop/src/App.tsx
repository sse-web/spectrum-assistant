import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {DEFAULT_SETTINGS, type CalEvent, type Client, type Contact, type ModelState, type Reminder, type Settings, type Task} from '../shared/types';
import CallsPane from './components/CallsPane';
import ChatPane from './components/ChatPane';
import Icon from './components/Icon';
import PlannerPane from './components/PlannerPane';
import SettingsDialog from './components/SettingsDialog';
import {useData} from './hooks/useData';
import {useVoice} from './hooks/useVoice';

type Toast = {id: number; text: string; kind: 'error' | 'info'};

export default function App() {
  const {data, save, reload} = useData();
  const [models, setModels] = useState<ModelState[]>([]);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [dismissedSetup, setDismissedSetup] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [systemDark, setSystemDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches);

  const toast = useCallback((text: string, kind: Toast['kind'] = 'error') => {
    const id = Date.now() + Math.random();
    setToasts(t => [...t, {id, text, kind}]);
    window.setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 6000);
  }, []);
  const refreshModels = useCallback(() => {window.spectrum.models.status().then(setModels);}, []);

  const settings: Settings = data?.settings ?? DEFAULT_SETTINGS;
  const dark = settings.theme === 'system' ? systemDark : settings.theme === 'dark';
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    window.spectrum.setTheme(dark);
  }, [dark]);
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const fn = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', fn);
    return () => mq.removeEventListener('change', fn);
  }, []);

  useEffect(() => {
    refreshModels();
    const a = window.spectrum.on('models:progress', ({kind, id, pct}) => setProgress(p => ({...p, [`${kind}:${id}`]: pct})));
    const b = window.spectrum.on('models:done', ({kind, id, error}) => {
      setProgress(p => {const n = {...p}; delete n[`${kind}:${id}`]; return n;});
      if (error) toast(`Download failed: ${error}`);
      refreshModels();
    });
    const c = window.spectrum.on('reminder:fired', (r: Reminder) => toast(`Reminder: ${r.title}`, 'info'));
    return () => {a(); b(); c();};
  }, [refreshModels, toast]);

  const earsReady = models.some(m => m.kind === 'ears' && m.id === settings.ears && m.installed);
  const voiceOpts = useMemo(() => ({ready: earsReady, onError: (m: string) => toast(m)}), [earsReady, toast]);
  const voice = useVoice(voiceOpts);

  // The first time, once the chosen models are all installed, setup is finished.
  const allReady = models.length > 0 && ['brain', 'voice', 'ears'].every(k => models.some(m => m.kind === k && m.installed && (k === 'voice' || m.id === (k === 'brain' ? settings.brain : settings.ears))));
  useEffect(() => {
    if (data && !settings.setupDone && allReady) save('settings', {...settings, setupDone: true});
  }, [allReady, data, save, settings]);

  const change = (patch: Partial<Settings>) => save('settings', {...settings, ...patch});
  const download = (kind: string, id: string) => {
    setProgress(p => ({...p, [`${kind}:${id}`]: 0}));
    window.spectrum.models.download(kind, id);
  };
  const downloadRecommended = () => {
    models.filter(m => !m.installed && (m.kind === 'voice' || (m.kind === 'brain' && m.id === settings.brain) || (m.kind === 'ears' && m.id === settings.ears)))
      .forEach(m => download(m.kind, m.id));
  };
  const dial = async (number: string, name: string) => {
    await window.spectrum.calls.dial(number, name);
    toast(`Calling ${name}…`, 'info');
  };
  const importContacts = async () => {
    const n = await window.spectrum.import.contacts();
    if (n) toast(`Imported ${n} contacts.`, 'info');
  };
  const importCalendar = async () => {
    const n = await window.spectrum.import.calendar();
    if (n) toast(`Imported ${n} events.`, 'info');
  };
  // Typed requests go through the same assistant, so "add task…" works here too.
  const send = (text: string) => voice.submit(text, false);

  if (!data) return <div className="boot">Starting Spectrum…</div>;
  const showSetup = settingsOpen || (!settings.setupDone && !dismissedSetup);

  return (
    <div className="shell">
      <div className="titlebar">
        <div className="brand"><span className="dot" /> SPECTRUM</div>
        <div className="status-chips">
          {(['brain', 'voice', 'ears'] as const).map(k => {
            const ok = models.some(m => m.kind === k && m.installed && (k === 'voice' || m.id === (k === 'brain' ? settings.brain : settings.ears)));
            return <span key={k} className={`chip-status ${ok ? 'ok' : ''}`}>{k[0].toUpperCase() + k.slice(1)} {ok ? '●' : '○'}</span>;
          })}
        </div>
        <div className="grow" />
        <button className="icon-btn nodrag" title="Toggle light or dark" onClick={() => change({theme: dark ? 'light' : 'dark'})}><Icon name={dark ? 'sun' : 'moon'} /></button>
        <button className="icon-btn nodrag" title="Settings" onClick={() => setSettingsOpen(true)}><Icon name="gear" /></button>
        <span className="overlay-space" />
      </div>

      <main className="layout">
        <CallsPane contacts={data.contacts} calls={data.calls} onSave={c => save('contacts', c)} onDial={dial} onImport={importContacts} />
        <ChatPane name={settings.name} turns={data.turns} phase={voice.phase} level={voice.level} partial={voice.partial} reply={voice.reply}
          asked={voice.asked} onToggle={voice.toggle} onStop={voice.stop} onSend={send} hotkey="Ctrl+Shift+Space" />
        <PlannerPane events={data.events} reminders={data.reminders} tasks={data.tasks} clients={data.clients} city={settings.city}
          onEvents={(e: CalEvent[]) => save('events', e)} onReminders={(r: Reminder[]) => save('reminders', r)}
          onTasks={(t: Task[]) => save('tasks', t)} onClients={(c: Client[]) => save('clients', c)} onAsk={send} onImport={importCalendar} />
      </main>

      {showSetup && (
        <SettingsDialog settings={settings} models={models} progress={progress} firstRun={!settings.setupDone} onChange={change}
          onDownload={download} onDownloadRecommended={downloadRecommended}
          onWipe={async () => {await window.spectrum.wipe(); reload();}}
          onClose={() => {setSettingsOpen(false); setDismissedSetup(true);}} />
      )}
      <div className="toasts">{toasts.map(t => <div key={t.id} className={`toast ${t.kind}`}>{t.text}</div>)}</div>
    </div>
  );
}
