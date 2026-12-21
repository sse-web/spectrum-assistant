import React from 'react';
import {VOICES, type BrainId, type EarsId, type ModelState, type Settings} from '../../shared/types';

type Props = {
  settings: Settings;
  models: ModelState[];
  progress: Record<string, number>;
  onChange: (patch: Partial<Settings>) => void;
  onDownload: (kind: string, id: string) => void;
  onDownloadRecommended: () => void;
  onResetDemo: () => void;
  onClose: () => void;
};

export default function SettingsDialog({
  settings,
  models,
  progress,
  onChange,
  onDownload,
  onDownloadRecommended,
  onResetDemo,
  onClose,
}: Props) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={e => e.stopPropagation()}>
        <div className="panel-head">
          <span className="panel-label">LOCAL AI MODELS (NO OLLAMA REQUIRED) & SETTINGS</span>
          <button type="button" className="ghost-btn small" onClick={onClose}>Close</button>
        </div>

        <p className="muted small">
          Models download once directly into your PC via embedded <code>node-llama-cpp</code>, <code>Whisper ONNX</code>, and <code>Kokoro-82M</code>. Zero cloud calls, zero Ollama server.
        </p>

        <div className="modal-grid">
          <div>
            <div className="sub-label">PROFILE & VOICE</div>
            <div className="field-stack">
              <label>
                <span>Your Name</span>
                <input value={settings.name} onChange={e => onChange({name: e.target.value})} />
              </label>
              <label>
                <span>Office / Brand Name</span>
                <input value={settings.officeName} onChange={e => onChange({officeName: e.target.value})} />
              </label>
              <label>
                <span>Kokoro Voice</span>
                <select value={settings.voice} onChange={e => onChange({voice: e.target.value})}>
                  {VOICES.map(([id, label]) => (
                    <option key={id} value={id}>{label}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>Active Brain Model</span>
                <select value={settings.brain} onChange={e => onChange({brain: e.target.value as BrainId})}>
                  {models.filter(m => m.kind === 'brain').map(m => (
                    <option key={m.id} value={m.id}>{m.label}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>Active Whisper Ears</span>
                <select value={settings.ears} onChange={e => onChange({ears: e.target.value as EarsId})}>
                  {models.filter(m => m.kind === 'ears').map(m => (
                    <option key={m.id} value={m.id}>{m.label}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="modal-actions">
              <button type="button" className="primary-btn" onClick={onDownloadRecommended}>
                Download Selected Stack
              </button>
              <button type="button" className="ghost-btn" onClick={onResetDemo}>
                Reset Sample Data
              </button>
            </div>
          </div>

          <div>
            <div className="sub-label">LOCAL MODEL WEIGHTS</div>
            <div className="model-list">
              {models.map(m => {
                const key = `${m.kind}:${m.id}`;
                const pct = progress[key];
                return (
                  <div key={key} className="model-row">
                    <div>
                      <div className="model-name">{m.label}</div>
                      <div className="muted small">{m.kind.toUpperCase()} · {m.size}</div>
                    </div>
                    {m.installed ? (
                      <span className="slot-pill pill-free">INSTALLED</span>
                    ) : pct !== undefined ? (
                      <span className="slot-pill pill-busy">{pct}%</span>
                    ) : (
                      <button type="button" className="chip-btn" onClick={() => onDownload(m.kind, m.id)}>
                        Download
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
