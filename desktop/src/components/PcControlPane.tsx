import React, {useState} from 'react';
import type {Client, PrepResult} from '../../shared/types';

type Props = {
  clients: Client[];
  prepResult: PrepResult | null;
  focusLeftSec: number;
  focusLabel: string;
  onRunPrep: (clientId: string) => Promise<void>;
  onStopFocus: () => void;
  onQuickAction: (action: 'notepad' | 'calculator' | 'minimize-others' | 'open-folder') => Promise<void>;
};

export default function PcControlPane({
  clients,
  prepResult,
  focusLeftSec,
  focusLabel,
  onRunPrep,
  onStopFocus,
  onQuickAction,
}: Props) {
  const [clientId, setClientId] = useState(clients.find(c => c.company.includes('Peak'))?.id ?? clients[0]?.id ?? '');
  const [busy, setBusy] = useState(false);

  const mm = String(Math.floor(focusLeftSec / 60)).padStart(2, '0');
  const ss = String(focusLeftSec % 60).padStart(2, '0');

  const triggerPrep = async () => {
    setBusy(true);
    await onRunPrep(clientId);
    setBusy(false);
  };

  return (
    <div className="split-grid">
      <section className="hud-panel">
        <div className="panel-head">
          <span className="panel-label">WINDOWS PC CONTROL · AUTOMATED CALL PREP</span>
          <span className="secure-pill">NATIVE OS</span>
        </div>

        <p className="muted">
          Select a client and Spectrum will pull their Second Brain dossier, write a structured meeting agenda, open it in Windows Notepad, and launch a 30-minute focus timer.
        </p>

        <div className="prep-controls">
          <select value={clientId} onChange={e => setClientId(e.target.value)}>
            {clients.map(c => (
              <option key={c.id} value={c.id}>
                {c.company} — {c.name} ({c.service})
              </option>
            ))}
          </select>
          <button type="button" className="primary-btn" onClick={triggerPrep} disabled={busy}>
            {busy ? 'Taking Controls…' : 'Prep Me for Call'}
          </button>
        </div>

        <div className="focus-card">
          <div>
            <div className="sub-label">FOCUS TIMER</div>
            <div className="focus-clock">{focusLeftSec > 0 ? `${mm}:${ss}` : '30:00'}</div>
            <div className="muted small">{focusLeftSec > 0 ? `Active: ${focusLabel}` : 'Starts automatically on Call Prep'}</div>
          </div>
          {focusLeftSec > 0 && (
            <button type="button" className="ghost-btn" onClick={onStopFocus}>
              Stop Timer
            </button>
          )}
        </div>

        <div className="sub-label">DIRECT WINDOWS ACTIONS</div>
        <div className="action-grid">
          <button type="button" className="chip-btn" onClick={() => onQuickAction('notepad')}>
            Open Notepad
          </button>
          <button type="button" className="chip-btn" onClick={() => onQuickAction('calculator')}>
            Open Calculator
          </button>
          <button type="button" className="chip-btn" onClick={() => onQuickAction('minimize-others')}>
            Minimize Background Apps
          </button>
          <button type="button" className="chip-btn" onClick={() => onQuickAction('open-folder')}>
            Open Local Data Folder
          </button>
        </div>
      </section>

      <section className="hud-panel">
        <div className="panel-head">
          <span className="panel-label">GENERATED MEETING AGENDA</span>
          {prepResult && <span className="slot-pill pill-free">READY</span>}
        </div>
        {prepResult ? (
          <div className="detail-body">
            <div className="muted small">Saved to: <code>{prepResult.agendaPath}</code></div>
            {prepResult.launchedApps.length > 0 && (
              <div className="muted small">Launched: {prepResult.launchedApps.join(', ')}</div>
            )}
            <pre className="code-box tall">{prepResult.agendaText}</pre>
          </div>
        ) : (
          <p className="muted">Click “Prep Me for Call” (or say “Prep me for Peak Roofing call”) to generate the agenda and launch your workspace.</p>
        )}
      </section>
    </div>
  );
}
