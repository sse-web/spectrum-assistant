import React, {useState} from 'react';
import {BRAINS, EARS, VOICES, type BrainId, type EarsId, type ModelState, type Settings} from '../../shared/types';
import Icon from './Icon';

type Tab = 'models' | 'general' | 'voice' | 'brain';
const TABS: [Tab, string][] = [['models', 'Models'], ['general', 'General'], ['voice', 'Voice'], ['brain', 'Brain']];

export default function SettingsDialog(p: {
  settings: Settings; models: ModelState[]; progress: Record<string, number>; firstRun: boolean; startTab?: Tab;
  onChange: (patch: Partial<Settings>) => void; onDownload: (kind: string, id: string) => void; onDownloadRecommended: () => void;
  onWipe: () => void; onClose: () => void;
}) {
  const [tab, setTab] = useState<Tab>(p.startTab ?? (p.firstRun ? 'models' : 'general'));
  const [confirm, setConfirm] = useState(false);
  const s = p.settings;
  const groups: [string, string, ModelState[]][] = [
    ['Brain', 'Understands you and writes the answers.', p.models.filter(m => m.kind === 'brain')],
    ['Voice', 'Speaks the answers out loud.', p.models.filter(m => m.kind === 'voice')],
    ['Ears', 'Turns what you say into text.', p.models.filter(m => m.kind === 'ears')],
  ];
  const chosen = (m: ModelState) => (m.kind === 'brain' ? s.brain === m.id : m.kind === 'ears' ? s.ears === m.id : true);

  return (
    <div className="overlay" onMouseDown={e => e.target === e.currentTarget && p.onClose()}>
      <div className="dialog" role="dialog" aria-label="Settings">
        <header className="dialog-head">
          <h2>{p.firstRun ? 'Welcome to Spectrum' : 'Settings'}</h2>
          <button className="icon-btn" onClick={p.onClose} aria-label="Close"><Icon name="plus" size={18} /></button>
        </header>
        <div className="seg"> {TABS.map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>

        <div className="dialog-body">
          {tab === 'models' && (
            <>
              <p className="muted">Everything runs on this PC. Download the models once, then Spectrum works offline.</p>
              <button className="btn primary wide" onClick={p.onDownloadRecommended}><Icon name="download" size={16} /> Download recommended ({BRAINS[s.brain].size} brain + voice + ears)</button>
              {groups.map(([title, hint, list]) => (
                <div key={title} className="card">
                  <b>{title}</b> <small className="muted">{hint}</small>
                  {list.map(m => {
                    const pct = p.progress[`${m.kind}:${m.id}`];
                    return (
                      <div key={m.id} className="row">
                        {m.kind !== 'voice' && (
                          <input type="radio" name={m.kind} checked={chosen(m)} onChange={() => p.onChange(m.kind === 'brain' ? {brain: m.id as BrainId} : {ears: m.id as EarsId})} />
                        )}
                        <div className="grow"><b>{m.label}</b><small>{m.size}</small></div>
                        {m.installed ? <span className="tag good">Installed</span>
                          : pct !== undefined ? <span className="tag">{pct}%</span>
                          : <button className="btn" onClick={() => p.onDownload(m.kind, m.id)}><Icon name="download" size={14} /> Get</button>}
                      </div>
                    );
                  })}
                </div>
              ))}
            </>
          )}

          {tab === 'general' && (
            <>
              <label className="label">Your name<input className="field" value={s.name} onChange={e => p.onChange({name: e.target.value})} /></label>
              <label className="label">Your city, for weather<input className="field" placeholder="For example Ludhiana" value={s.city} onChange={e => p.onChange({city: e.target.value})} /></label>
              <div className="label">Appearance
                <div className="seg">{(['system', 'light', 'dark'] as const).map(t => <button key={t} className={s.theme === t ? 'on' : ''} onClick={() => p.onChange({theme: t})}>{t[0].toUpperCase() + t.slice(1)}</button>)}</div>
              </div>
              <p className="muted">Press <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>Space</kbd> anywhere to talk to Spectrum. Closing the window keeps it in the tray.</p>
              <div className="card danger-zone">
                <b>Destroy everything</b>
                <p className="muted">Deletes chats, memory, contacts, clients, tasks, events and reminders, then starts as a new person. Downloaded models stay.</p>
                {confirm
                  ? <div className="two"><button className="btn" onClick={() => setConfirm(false)}>Cancel</button><button className="btn danger" onClick={() => {p.onWipe(); setConfirm(false); p.onClose();}}>Yes, erase</button></div>
                  : <button className="btn danger" onClick={() => setConfirm(true)}><Icon name="trash" size={14} /> Erase everything</button>}
              </div>
            </>
          )}

          {tab === 'voice' && (
            <>
              <div className="label">Spoken replies
                <div className="seg"><button className={s.speak ? 'on' : ''} onClick={() => p.onChange({speak: true})}>On</button><button className={!s.speak ? 'on' : ''} onClick={() => p.onChange({speak: false})}>Off</button></div>
              </div>
              <label className="label">Voice
                <select className="field" value={s.voice} onChange={e => p.onChange({voice: e.target.value})}>{VOICES.map(([id, l]) => <option key={id} value={id}>{l}</option>)}</select>
              </label>
              <label className="label">Speed: {s.speed.toFixed(2)}×
                <input type="range" min="0.8" max="1.3" step="0.05" value={s.speed} onChange={e => p.onChange({speed: Number(e.target.value)})} />
              </label>
            </>
          )}

          {tab === 'brain' && (
            <>
              <div className="label">Personality
                <div className="seg">{(['friendly', 'professional', 'witty'] as const).map(x => <button key={x} className={s.persona === x ? 'on' : ''} onClick={() => p.onChange({persona: x})}>{x[0].toUpperCase() + x.slice(1)}</button>)}</div>
              </div>
              <div className="label">Reply length
                <div className="seg">{(['short', 'medium', 'long'] as const).map(x => <button key={x} className={s.length === x ? 'on' : ''} onClick={() => p.onChange({length: x})}>{x[0].toUpperCase() + x.slice(1)}</button>)}</div>
              </div>
              <p className="muted">A bigger brain answers better but thinks for longer. Choose one under Models. Shorter replies are faster.</p>
            </>
          )}
        </div>
        {p.firstRun && <footer className="dialog-foot"><button className="btn" onClick={p.onClose}>Skip for now</button></footer>}
      </div>
    </div>
  );
}
