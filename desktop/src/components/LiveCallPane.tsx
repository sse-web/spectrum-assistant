import React, {useEffect, useRef, useState} from 'react';
import type {CalEvent, CallMessage} from '../../shared/types';
import type {Phase} from '../hooks/useVoice';

const HOURS = [9, 10, 11, 12, 13, 14, 15, 16, 17];
const fmtHour = (h: number) => `${h % 12 === 0 ? 12 : h % 12}:00 ${h >= 12 ? 'PM' : 'AM'}`;

type Props = {
  messages: CallMessage[];
  events: CalEvent[];
  phase: Phase;
  level: number;
  partial: string;
  reply: string;
  onToggleMic: () => void;
  onStop: () => void;
  onSend: (text: string, speak: boolean, heardByWhisper?: boolean) => void;
  onQuickBook: (hour: number) => void;
};

export default function LiveCallPane({
  messages,
  events,
  phase,
  level,
  partial,
  reply,
  onToggleMic,
  onStop,
  onSend,
  onQuickBook,
}: Props) {
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({behavior: 'smooth'});
  }, [messages.length, reply, partial]);

  const byHour = new Map<number, CalEvent>();
  for (const ev of events) {
    byHour.set(new Date(ev.start).getHours(), ev);
  }
  const freeCount = HOURS.filter(h => !byHour.has(h)).length;

  const isCallerActive = phase === 'listening' || phase === 'transcribing';
  const isAgentActive = phase === 'thinking' || phase === 'speaking';

  const submitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    onSend(input.trim(), true, false);
    setInput('');
  };

  return (
    <div className="call-grid">
      {/* Left: LIVE CALL panel */}
      <section className="hud-panel call-left">
        <div className="panel-head">
          <span className="panel-label">LIVE CALL</span>
          <span className="secure-pill">● SECURE</span>
        </div>

        <div className="caller-stage">
          <div
            className={`radial-ring ${isCallerActive ? 'caller-hot' : isAgentActive ? 'agent-hot' : ''}`}
            style={{'--lvl': String(Math.max(0.18, level))} as React.CSSProperties}
          >
            <div className="radial-bars">
              {Array.from({length: 36}).map((_, i) => {
                const h = 10 + ((Math.sin(i * 1.4) + 1) * 9) + (isCallerActive || isAgentActive ? 12 : 0);
                return (
                  <span
                    key={i}
                    className="radial-bar"
                    style={{
                      transform: `rotate(${i * 10}deg) translateY(-64px)`,
                      height: `${h}px`,
                    }}
                  />
                );
              })}
            </div>
            <div className="caller-avatar">E</div>
          </div>

          <h2 className="caller-name">Emma</h2>
          <div className="caller-company">LUNA BAKERY</div>

          <button
            type="button"
            className={`speaking-badge ${isCallerActive ? 'active' : ''}`}
            onClick={onToggleMic}
          >
            <span className="mini-bars">
              <i />
              <i />
              <i />
            </span>
            {phase === 'listening'
              ? 'LISTENING · CLICK TO FINISH'
              : phase === 'transcribing'
              ? 'WHISPER TRANSCRIBING…'
              : phase === 'thinking'
              ? 'BRAIN THINKING…'
              : phase === 'speaking'
              ? 'SPECTRUM SPEAKING'
              : 'CALLER SPEAKING · TALK'}
          </button>

          {phase !== 'idle' && (
            <button type="button" className="ghost-btn small" onClick={onStop}>
              Stop Audio
            </button>
          )}
        </div>

        <div className="sim-box">
          <div className="sim-title">TEST CALL SIMULATOR</div>
          <div className="sim-actions">
            <button
              type="button"
              className="chip-btn"
              onClick={() => onSend("Great, let's do the 3PM slot for Emma. Looking forward to it!", true, true)}
            >
              Simulate: Book 3:00 PM
            </button>
            <button
              type="button"
              className="chip-btn"
              onClick={() => onSend('What free slots do you have tomorrow?', true, true)}
            >
              Simulate: Ask Free Slots
            </button>
          </div>
        </div>
      </section>

      {/* Center: LIVE TRANSCRIPT panel */}
      <section className="hud-panel call-center">
        <div className="panel-head">
          <span className="panel-label">LIVE TRANSCRIPT</span>
          <span className="muted-tag">LOCAL WHISPER · ON-DEVICE</span>
        </div>

        <div className="transcript-feed">
          {messages.map(m => (
            <div key={m.id} className={`bubble ${m.speaker === 'agent' ? 'bubble-agent' : 'bubble-caller'}`}>
              <div className="bubble-meta">
                <span className="bubble-role">{m.speaker === 'agent' ? 'SPECTRUM' : 'CALLER'}</span>
                {m.heardByWhisper && <span className="whisper-tag">HEARD BY LOCAL WHISPER</span>}
              </div>
              <p className="bubble-text">{m.text}</p>
            </div>
          ))}

          {partial && (
            <div className="bubble bubble-caller live-draft">
              <div className="bubble-meta">
                <span className="bubble-role">CALLER</span>
                <span className="whisper-tag">LIVE WHISPER</span>
              </div>
              <p className="bubble-text">{partial}</p>
            </div>
          )}

          {reply && (
            <div className="bubble bubble-agent live-draft">
              <div className="bubble-meta">
                <span className="bubble-role">SPECTRUM</span>
                <span className="whisper-tag cyan">STREAMING LOCAL</span>
              </div>
              <p className="bubble-text">{reply}</p>
            </div>
          )}
          <div ref={endRef} />
        </div>

        <form className="command-bar" onSubmit={submitForm}>
          <input
            type="text"
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder='Type or speak: "Let’s do 3pm", "Show me Jarvis City", "Give yourself a new skill…"'
          />
          <button type="submit" className="primary-btn">
            Send
          </button>
        </form>
      </section>

      {/* Right: TOMORROW CALENDAR panel */}
      <section className="hud-panel call-right">
        <div className="panel-head">
          <span className="panel-label">TOMORROW</span>
          <span className="free-count">{freeCount} FREE</span>
        </div>

        <div className="slot-list">
          {HOURS.map(h => {
            const ev = byHour.get(h);
            const state = !ev ? 'free' : ev.status === 'booked' ? 'booked' : 'busy';
            return (
              <div
                key={h}
                className={`slot-row slot-${state}`}
                onClick={() => !ev && onQuickBook(h)}
                title={!ev ? `Click to book ${fmtHour(h)} for Emma` : ev.title}
              >
                <span className="slot-time">{fmtHour(h)}</span>
                <span className="slot-title">{ev ? ev.title : 'Open'}</span>
                <span className={`slot-pill pill-${state}`}>
                  {state === 'booked' ? 'BOOKED' : state === 'busy' ? 'BUSY' : 'FREE'}
                </span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
