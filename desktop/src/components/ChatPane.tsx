import React, {useEffect, useRef, useState} from 'react';
import type {Turn} from '../../shared/types';
import type {Phase} from '../hooks/useVoice';
import Icon from './Icon';
import Orb from './Orb';
import Wave from './Wave';

const SUGGEST = ['What’s on my calendar today?', 'Free slots tomorrow', 'News today', 'Remind me to stretch in 30 minutes', 'Call Rohan', 'Add task send the invoice'];
const STATUS: Record<Phase, string> = {idle: 'Ready', listening: 'Listening…', transcribing: 'Hearing you…', thinking: 'Thinking…', speaking: 'Speaking…'};

export default function ChatPane(p: {
  name: string; turns: Turn[]; phase: Phase; level: number; partial: string; reply: string; asked: string;
  onToggle: () => void; onStop: () => void; onSend: (t: string) => void; hotkey: string;
}) {
  const [text, setText] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const busy = p.phase !== 'idle';
  useEffect(() => {end.current?.scrollIntoView({behavior: 'smooth', block: 'end'});}, [p.turns.length, p.reply, p.partial, p.asked]);
  const send = () => {
    if (!text.trim() || busy) return;
    p.onSend(text.trim());
    setText('');
  };
  const empty = !p.turns.length && !p.asked && !p.partial;
  const h = new Date().getHours();

  return (
    <section className="pane chat">
      <header className="chat-head">
        <Orb phase={p.phase} level={p.level} size={52} onClick={p.onToggle} />
        <div className="grow">
          <h2>Spectrum</h2>
          <small className={`status ${p.phase}`}>{STATUS[p.phase]}</small>
        </div>
        {busy && <button className="btn danger" onClick={p.onStop}><Icon name="stop" size={14} /> Stop</button>}
      </header>

      <div className="messages">
        {empty && (
          <div className="welcome">
            <Orb phase={p.phase} level={p.level} size={200} onClick={p.onToggle} />
            <p className="muted">{h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'}</p>
            <h1>{p.name}</h1>
            <p className="muted">Click the orb or press <kbd>{p.hotkey}</kbd> and just talk.</p>
            <div className="chips">
              {SUGGEST.map(s => <button key={s} className="chip" onClick={() => p.onSend(s)}>{s}</button>)}
            </div>
          </div>
        )}
        {p.turns.slice(-60).map(t => (
          <React.Fragment key={t.id}>
            <div className="bubble me">{t.said}</div>
            {t.quiet ? <div className="done-tag">{t.response}</div> : <div className="bubble bot">{t.response}{t.interrupted && <small className="muted block">Interrupted · written, not spoken</small>}</div>}
          </React.Fragment>
        ))}
        {(p.partial || p.asked) && <div className="bubble me live">{p.asked || p.partial}</div>}
        {p.reply && <div className="bubble bot live">{p.reply}</div>}
        <div ref={end} />
      </div>

      <div className="composer-wrap">
        {p.phase === 'listening' && <Wave active level={p.level} />}
        <div className="composer">
          <textarea rows={1} placeholder="Type to Spectrum, or press the mic…" value={text} onChange={e => setText(e.target.value)}
            onKeyDown={e => {if (e.key === 'Enter' && !e.shiftKey) {e.preventDefault(); send();}}} />
          {text.trim() ? (
            <button className="send" onClick={send} aria-label="Send"><Icon name="send" /></button>
          ) : (
            <button className={`send mic ${p.phase === 'listening' ? 'live' : ''}`} onClick={p.onToggle} aria-label="Talk"><Icon name="mic" /></button>
          )}
        </div>
      </div>
    </section>
  );
}
