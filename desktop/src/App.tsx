import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  BRAINS,
  DEFAULT_SETTINGS,
  EARS,
  type Client,
  type ModelState,
  type PrepResult,
  type Settings,
  type SystemMetrics,
  type TabId,
} from '../shared/types';
import CityPane from './components/CityPane';
import CommandCenterPane from './components/CommandCenterPane';
import LiveCallPane from './components/LiveCallPane';
import PcControlPane from './components/PcControlPane';
import SettingsDialog from './components/SettingsDialog';
import SkillsPane from './components/SkillsPane';
import {useData} from './hooks/useData';
import {useVoice} from './hooks/useVoice';

type Toast = {id: number; text: string; kind: 'error' | 'info'};

export default function App() {
  const {data, save, reload} = useData();
  const [tab, setTab] = useState<TabId>('call');
  const [models, setModels] = useState<ModelState[]>([]);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [metrics, setMetrics] = useState<SystemMetrics>({
    cpuPct: 9,
    memUsedGb: 5.4,
    memTotalGb: 16,
    memPct: 34,
    cloudCalls: 0,
    cloudBytes: 0,
    platform: 'win32',
  });
  const [prepResult, setPrepResult] = useState<PrepResult | null>(null);
  const [focusLeftSec, setFocusLeftSec] = useState(0);
  const [focusLabel, setFocusLabel] = useState('');

  const toast = useCallback((text: string, kind: Toast['kind'] = 'info') => {
    const id = Date.now() + Math.random();
    setToasts(t => [...t, {id, text, kind}]);
    window.setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 5000);
  }, []);

  const refreshModels = useCallback(() => {
    window.spectrum.models.status().then(setModels);
  }, []);

  useEffect(() => {
    refreshModels();
    window.spectrum.sys.metrics().then(setMetrics);
    const a = window.spectrum.on('models:progress', ({kind, id, pct}) =>
      setProgress(p => ({...p, [`${kind}:${id}`]: pct})),
    );
    const b = window.spectrum.on('models:done', ({kind, id, error}) => {
      setProgress(p => {
        const n = {...p};
        delete n[`${kind}:${id}`];
        return n;
      });
      if (error) toast(`Download failed: ${error}`, 'error');
      else toast(`Installed ${kind}: ${id}`, 'info');
      refreshModels();
    });
    const c = window.spectrum.on('sys:metrics', (m: SystemMetrics) => setMetrics(m));
    const d = window.spectrum.on('ui:tab', (next: TabId) => setTab(next));
    const e = window.spectrum.on('ui:focus', ({minutes, label}: {minutes: number; label: string}) => {
      setFocusLeftSec(minutes * 60);
      setFocusLabel(label);
    });
    const f = window.spectrum.on('ui:prep', (p: PrepResult) => setPrepResult(p));
    return () => {
      a();
      b();
      c();
      d();
      e();
      f();
    };
  }, [refreshModels, toast]);

  // Session timer (top-right clock matching the video HUD)
  useEffect(() => {
    const id = window.setInterval(() => setElapsedSec(s => s + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Focus countdown timer
  useEffect(() => {
    if (focusLeftSec <= 0) return;
    const id = window.setInterval(() => setFocusLeftSec(s => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(id);
  }, [focusLeftSec > 0]);

  const settings: Settings = data?.settings ?? DEFAULT_SETTINGS;
  const earsReady = models.some(m => m.kind === 'ears' && m.id === settings.ears && m.installed);
  const voiceOpts = useMemo(() => ({ready: earsReady, onError: (m: string) => toast(m, 'error')}), [earsReady, toast]);
  const voice = useVoice(voiceOpts);

  const changeSettings = (patch: Partial<Settings>) => save('settings', {...settings, ...patch});

  const download = (kind: string, id: string) => {
    setProgress(p => ({...p, [`${kind}:${id}`]: 0}));
    window.spectrum.models.download(kind, id);
  };

  const downloadRecommended = () => {
    models
      .filter(
        m =>
          !m.installed &&
          (m.kind === 'voice' ||
            (m.kind === 'brain' && m.id === settings.brain) ||
            (m.kind === 'ears' && m.id === settings.ears)),
      )
      .forEach(m => download(m.kind, m.id));
  };

  const handleQuickBook = async (hour: number) => {
    const res = await window.spectrum.call.book(hour, 'Emma', 'Luna Bakery');
    toast(res.text, res.ok ? 'info' : 'error');
  };

  const handleScanQuiet = async () => {
    const res = await window.spectrum.city.scan();
    toast(`Scanned ${res.quiet.length} quiet clients & drafted ${res.topThree.length} follow-ups.`, 'info');
  };

  const handleAddClient = (c: Client) => {
    if (!data) return;
    save('clients', [c, ...data.clients]);
    toast(`Added ${c.company} to Client City.`, 'info');
  };

  const handleRunPrep = async (clientId: string) => {
    const res = await window.spectrum.control.prep(clientId);
    setPrepResult(res);
    setFocusLeftSec(res.focusMinutes * 60);
    setFocusLabel(res.clientName);
    toast(`Prepared ${res.clientName} workspace & started 30m focus timer.`, 'info');
  };

  const handleQuickAction = async (action: 'notepad' | 'calculator' | 'minimize-others' | 'open-folder') => {
    const msg = await window.spectrum.control.action(action);
    toast(msg, 'info');
  };

  const handleToggleTask = (id: string) => {
    if (!data) return;
    save(
      'tasks',
      data.tasks.map(t => (t.id === id ? {...t, done: !t.done} : t)),
    );
  };

  if (!data) return <div className="boot">Initializing Spectrum Agent OS…</div>;

  const timerStr = `${String(Math.floor(elapsedSec / 60)).padStart(2, '0')}:${String(elapsedSec % 60).padStart(2, '0')}`;
  const earActive = voice.phase === 'listening' || voice.phase === 'transcribing';
  const brainActive = voice.phase === 'thinking';
  const voiceActive = voice.phase === 'speaking';

  return (
    <div className="shell">
      {/* Top Telemetry Bar */}
      <header className="topbar">
        <div className="topbar-left">
          <span className="live-dot" />
          <span className="top-title">
            {window.spectrum.isDesktop ? 'Spectrum Agent OS · runs on your PC · 100% offline' : 'Spectrum Agent OS · Web Preview Mode · 100% local'}
          </span>
        </div>

        <div className="telemetry-pills nodrag">
          <span className="t-pill">EARS <strong>{EARS[settings.ears].shortLabel}</strong></span>
          <span className="t-pill">BRAIN <strong>{BRAINS[settings.brain].shortLabel}</strong></span>
          <span className="t-pill">VOICE <strong>Kokoro</strong></span>
          <span className="t-pill green">CLOUD CALLS <strong>{metrics.cloudCalls}</strong></span>
        </div>

        <div className="topbar-right nodrag">
          <span className="clock-readout">{timerStr}</span>
          <button type="button" className="ghost-btn small" onClick={() => setSettingsOpen(true)}>
            Models & Settings
          </button>
          <span className="win-overlay-pad" />
        </div>
      </header>

      {/* 5-Upgrade Mode Navigation */}
      <nav className="mode-nav">
        {(
          [
            ['call', '1 · Live Call'],
            ['city', '2 · Client City'],
            ['skills', '3 · Self-Writing Skills'],
            ['command', '4 · Command Center'],
            ['control', '5 · PC Control'],
          ] as Array<[TabId, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`nav-tab ${tab === id ? 'active' : ''}`}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </nav>

      {/* Main Workspace */}
      <main className="workspace">
        {tab === 'call' && (
          <LiveCallPane
            messages={data.callMessages}
            events={data.events}
            phase={voice.phase}
            level={voice.level}
            partial={voice.partial}
            reply={voice.reply}
            onToggleMic={voice.toggle}
            onStop={voice.stop}
            onSend={voice.submit}
            onQuickBook={handleQuickBook}
          />
        )}
        {tab === 'city' && (
          <CityPane clients={data.clients} onScanQuiet={handleScanQuiet} onAddClient={handleAddClient} />
        )}
        {tab === 'skills' && (
          <SkillsPane
            skills={data.skills}
            onCreateSkill={inst => window.spectrum.skills.create(inst)}
            onRunSandbox={(code, input) => window.spectrum.skills.run(code, input)}
          />
        )}
        {tab === 'command' && (
          <CommandCenterPane data={data} metrics={metrics} onToggleTask={handleToggleTask} />
        )}
        {tab === 'control' && (
          <PcControlPane
            clients={data.clients}
            prepResult={prepResult}
            focusLeftSec={focusLeftSec}
            focusLabel={focusLabel}
            onRunPrep={handleRunPrep}
            onStopFocus={() => setFocusLeftSec(0)}
            onQuickAction={handleQuickAction}
          />
        )}
      </main>

      {/* Bottom Pipeline & Hardware Telemetry Footer (matches screenshot) */}
      <footer className="pipeline-footer">
        <div className="hw-readout">
          <span>CPU <strong>{metrics.cpuPct}%</strong></span>
          <span>RAM <strong>{metrics.memUsedGb}/{metrics.memTotalGb} GB</strong></span>
        </div>

        <div className="pipeline-nodes">
          <div className={`pipe-node ${earActive ? 'hot-red' : ''}`}>
            <span>EAR</span> <strong>Whisper</strong>
          </div>
          <span className="pipe-line" />
          <div className={`pipe-node ${brainActive ? 'hot-cyan' : ''}`}>
            <span>BRAIN</span> <strong>{BRAINS[settings.brain].shortLabel}</strong>
          </div>
          <span className="pipe-line" />
          <div className={`pipe-node ${voiceActive ? 'hot-green' : ''}`}>
            <span>VOICE</span> <strong>Kokoro</strong>
          </div>
        </div>

        <div className="hw-readout right">
          <span>HOTKEY <strong>Ctrl+Shift+Space</strong></span>
        </div>
      </footer>

      {settingsOpen && (
        <SettingsDialog
          settings={settings}
          models={models}
          progress={progress}
          onChange={changeSettings}
          onDownload={download}
          onDownloadRecommended={downloadRecommended}
          onResetDemo={async () => {
            await window.spectrum.resetDemo();
            reload();
            toast('Sample workspace restored.', 'info');
          }}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      <div className="toasts">
        {toasts.map(t => (
          <div key={t.id} className={`toast ${t.kind}`}>
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
}
