import React, {useMemo, useState} from 'react';
import type {CallLog, Contact} from '../../shared/types';
import Icon from './Icon';

const hue = (s: string) => [...s].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
const initials = (n: string) => n.split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase()).join('') || '#';
const ago = (ms: number) => {
  const m = Math.round((Date.now() - ms) / 60000);
  return m < 1 ? 'Just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : new Date(ms).toLocaleDateString('en-IN', {day: 'numeric', month: 'short'});
};

export default function CallsPane({contacts, calls, onSave, onDial, onImport}: {
  contacts: Contact[]; calls: CallLog[]; onSave: (c: Contact[]) => void; onDial: (number: string, name: string) => void; onImport: () => void;
}) {
  const [tab, setTab] = useState<'contacts' | 'keypad' | 'recent'>('contacts');
  const [q, setQ] = useState('');
  const [dial, setDial] = useState('');
  const list = useMemo(() => {
    const s = q.toLowerCase();
    return contacts.filter(c => !s || c.name.toLowerCase().includes(s) || c.number.includes(s))
      .sort((a, b) => Number(!!b.fav) - Number(!!a.fav) || a.name.localeCompare(b.name));
  }, [contacts, q]);
  const avatar = (name: string) => <span className="avatar" style={{background: `hsl(${hue(name)} 60% 45%)`}}>{initials(name)}</span>;
  const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];

  return (
    <section className="pane calls">
      <header className="pane-head">
        <h2><Icon name="phone" size={20} /> Calls</h2>
        <button className="icon-btn" title="Import contacts (.vcf or .csv)" onClick={onImport}><Icon name="upload" /></button>
      </header>
      <div className="seg">
        {(['contacts', 'keypad', 'recent'] as const).map(t => (
          <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t[0].toUpperCase() + t.slice(1)}</button>
        ))}
      </div>

      {tab === 'contacts' && (
        <>
          <input className="field" placeholder="Search contacts or numbers" value={q} onChange={e => setQ(e.target.value)} />
          <div className="scroll">
            {list.map(c => (
              <div key={c.id} className="row">
                {avatar(c.name)}
                <div className="grow"><b>{c.name}</b><small>{c.number}</small></div>
                <button className={`icon-btn ${c.fav ? 'gold' : ''}`} title="Favourite" onClick={() => onSave(contacts.map(x => (x.id === c.id ? {...x, fav: !x.fav} : x)))}><Icon name="star" size={16} /></button>
                <button className="call-btn" title={`Call ${c.name}`} onClick={() => onDial(c.number, c.name)}><Icon name="phone" size={16} /></button>
              </div>
            ))}
            {!list.length && (
              <div className="empty">
                <p>{contacts.length ? 'No contact matches.' : 'No contacts yet.'}</p>
                {!contacts.length && <button className="btn" onClick={onImport}><Icon name="upload" size={16} /> Import contacts</button>}
                <small>You can also say “call Rohan” once they are imported.</small>
              </div>
            )}
          </div>
        </>
      )}

      {tab === 'keypad' && (
        <div className="keypad">
          <input className="dial" value={dial} placeholder="Enter a number" onChange={e => setDial(e.target.value.replace(/[^\d+*#]/g, ''))}
            onKeyDown={e => e.key === 'Enter' && dial && onDial(dial, dial)} />
          <div className="keys">
            {KEYS.map(k => <button key={k} onClick={() => setDial(dial + k)}>{k}</button>)}
          </div>
          <div className="keys-actions">
            <button className="icon-btn" onClick={() => setDial(dial.slice(0, -1))} title="Delete"><Icon name="backspace" /></button>
            <button className="call-btn big" disabled={!dial} onClick={() => onDial(dial, contacts.find(c => c.number.replace(/\D/g, '').endsWith(dial.replace(/\D/g, '')) && dial.length > 5)?.name ?? dial)}><Icon name="phone" size={22} /></button>
            <span />
          </div>
        </div>
      )}

      {tab === 'recent' && (
        <div className="scroll">
          {calls.map(c => (
            <div key={c.id} className="row">
              {avatar(c.name)}
              <div className="grow"><b>{c.name}</b><small>{c.number} · {ago(c.at)}</small></div>
              <button className="call-btn" title="Call again" onClick={() => onDial(c.number, c.name)}><Icon name="phone" size={16} /></button>
            </div>
          ))}
          {!calls.length && <div className="empty"><p>No calls yet.</p></div>}
        </div>
      )}
      <footer className="note">Calls open in Phone Link or your default calling app. Spectrum can’t answer or record calls on Windows.</footer>
    </section>
  );
}
