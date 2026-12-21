import React, {useState} from 'react';
import type {Skill} from '../../shared/types';

type Props = {
  skills: Skill[];
  onCreateSkill: (instruction: string) => Promise<Skill>;
  onRunSandbox: (code: string, input: string) => Promise<{ok: boolean; output: string; error?: string; durationMs: number}>;
};

export default function SkillsPane({skills, onCreateSkill, onRunSandbox}: Props) {
  const [selectedId, setSelectedId] = useState(skills[0]?.id ?? '');
  const [instruction, setInstruction] = useState('');
  const [creating, setCreating] = useState(false);
  const [testInput, setTestInput] = useState(skills[0]?.sampleInput ?? '');
  const [runResult, setRunResult] = useState<{ok: boolean; output: string; error?: string; durationMs: number} | null>(null);

  const selected = skills.find(s => s.id === selectedId) ?? skills[0];

  const selectSkill = (sk: Skill) => {
    setSelectedId(sk.id);
    setTestInput(sk.sampleInput);
    setRunResult(null);
  };

  const create = async (promptText: string) => {
    if (!promptText.trim()) return;
    setCreating(true);
    const sk = await onCreateSkill(promptText.trim());
    setCreating(false);
    setInstruction('');
    selectSkill(sk);
  };

  const runCurrent = async () => {
    if (!selected) return;
    const res = await onRunSandbox(selected.code, testInput);
    setRunResult(res);
  };

  return (
    <div className="split-grid skills-layout">
      <section className="hud-panel">
        <div className="panel-head">
          <span className="panel-label">SKILLS I WROTE ({skills.length})</span>
          <span className="secure-pill">SANDBOXED VM</span>
        </div>

        <div className="skill-list">
          {skills.map(sk => (
            <button
              key={sk.id}
              type="button"
              className={`skill-card ${sk.id === selected?.id ? 'sel' : ''}`}
              onClick={() => selectSkill(sk)}
            >
              <div className="skill-card-top">
                <span className="skill-name">{sk.name}</span>
                <span className={`slot-pill ${sk.sandboxPassed ? 'pill-free' : 'pill-quiet'}`}>
                  {sk.sandboxPassed ? 'PASS' : 'ERR'}
                </span>
              </div>
              <p className="muted small">{sk.description}</p>
            </button>
          ))}
        </div>

        <div className="quick-prompts">
          <div className="sub-label">1-CLICK SKILL UPGRADES</div>
          <button type="button" className="chip-btn" onClick={() => create('Summarize meeting notes into bullet points and action items')}>
            + Meeting Summarizer
          </button>
          <button type="button" className="chip-btn" onClick={() => create('Draft a warm proposal email for a new client')}>
            + Proposal Writer
          </button>
        </div>
      </section>

      <section className="hud-panel skill-editor-panel">
        <div className="panel-head">
          <span className="panel-label">SELF-WRITING SKILL ENGINE · ISOLATED JS SANDBOX</span>
          <span className="muted-tag">NO NETWORK · NO FS · 300ms LIMIT</span>
        </div>

        <form
          className="command-bar"
          onSubmit={e => {
            e.preventDefault();
            create(instruction);
          }}
        >
          <input
            value={instruction}
            onChange={e => setInstruction(e.target.value)}
            placeholder='Describe any repeated job: "Reply to Google reviews in a warm personal way"'
          />
          <button type="submit" className="primary-btn" disabled={creating}>
            {creating ? 'Writing & Testing…' : 'Write Skill'}
          </button>
        </form>

        {selected && (
          <div className="skill-workspace">
            <div className="sub-label">GENERATED JAVASCRIPT ({selected.name}.js)</div>
            <pre className="code-box">{selected.code}</pre>

            <div className="sub-label">TEST IN ISOLATED SANDBOX</div>
            <div className="sandbox-row">
              <textarea
                rows={3}
                value={testInput}
                onChange={e => setTestInput(e.target.value)}
                placeholder="Paste a review, meeting note, or sample input…"
              />
              <button type="button" className="primary-btn" onClick={runCurrent}>
                Run in Sandbox
              </button>
            </div>

            <div className="sub-label">
              SANDBOX OUTPUT {runResult ? `(${runResult.durationMs} ms · ${runResult.ok ? 'PASSED' : 'BLOCKED'})` : '(LAST TEST)'}
            </div>
            <div className={`draft-card ${runResult && !runResult.ok ? 'err-card' : ''}`}>
              <pre className="output-pre">{runResult ? (runResult.ok ? runResult.output : runResult.error) : selected.lastTestOutput}</pre>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
