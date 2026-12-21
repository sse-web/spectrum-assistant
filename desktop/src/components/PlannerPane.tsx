import React, {useEffect, useMemo, useState} from 'react';
import type {Briefing, CalEvent, Client, Reminder, Task} from '../../shared/types';
import Icon from './Icon';

type Tab = 'today' | 'calendar' | 'tasks' | 'clients';
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const startOf = (ms: number) => new Date(ms).setHours(0, 0, 0, 0);
const time = (ms: number) => new Date(ms).toLocaleTimeString('en-IN', {hour: 'numeric', minute: '2-digit'});
const dayName = (ms: number) => {
  const diff = Math.round((startOf(ms) - startOf(Date.now())) / 86400000);
  return diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : new Date(ms).toLocaleDateString('en-IN', {weekday: 'long', day: 'numeric', month: 'short'});
};

type Item = {key: string; at: number; end?: number; title: string; kind: 'event' | 'reminder'; allDay?: boolean; daily?: boolean};
function agenda(events: CalEvent[], reminders: Reminder[], from: number, to: number): Item[] {
  const out: Item[] = events.filter(e => e.end > from && e.start < to).map(e => ({key: e.id, at: e.start, end: e.end, title: e.title, kind: 'event', allDay: e.allDay}));
  for (const r of reminders) {
    let at = r.at;
    while (r.daily && at < from) at += 86400000;
    if (at >= from && at < to) out.push({key: r.id + at, at, title: r.title, kind: 'reminder', daily: r.daily});
  }
  return out.sort((a, b) => a.at - b.at);
}

export default function PlannerPane(p: {
  events: CalEvent[]; reminders: Reminder[]; tasks: Task[]; clients: Client[];
  onEvents: (e: CalEvent[]) => void; onReminders: (r: Reminder[]) => void; onTasks: (t: Task[]) => void; onClients: (c: Client[]) => void;
  onAsk: (text: string) => void; onImport: () => void; city: string;
}) {
  const [tab, setTab] = useState<Tab>('today');
  const [brief, setBrief] = useState<Briefing | null>(null);
  const [loading, setLoading] = useState(false);
  const [quick, setQuick] = useState('');
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [picked, setPicked] = useState(() => startOf(Date.now()));
  const [form, setForm] = useState({title: '', time: '10:00', mins: 60});
  const [task, setTask] = useState('');
  const [clientName, setClientName] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [note, setNote] = useState('');

  const refresh = () => {
    setLoading(true);
    window.spectrum.briefing().then(setBrief).finally(() => setLoading(false));
  };
  useEffect(refresh, [p.city]);

  const today = startOf(Date.now());
  const upcoming = useMemo(() => agenda(p.events, p.reminders, Date.now() - 3600000, today + 2 * 86400000), [p.events, p.reminders, today]);
  const groups = useMemo(() => {
    const g: [string, Item[]][] = [];
    upcoming.forEach(i => {
      const d = dayName(i.at);
      g.at(-1)?.[0] === d ? g.at(-1)![1].push(i) : g.push([d, [i]]);
    });
    return g;
  }, [upcoming]);

  const cells = useMemo(() => {
    const first = month.getDay();
    return Array.from({length: 42}, (_, i) => new Date(month.getFullYear(), month.getMonth(), i - first + 1));
  }, [month]);
  const dots = useMemo(() => {
    const map = new Map<number, number>();
    cells.forEach(d => map.set(+d, agenda(p.events, p.reminders, +d, +d + 86400000).length));
    return map;
  }, [cells, p.events, p.reminders]);
  const dayItems = agenda(p.events, p.reminders, picked, picked + 86400000);
  const quietDays = (c: Client) => Math.floor((Date.now() - c.last) / 86400000);

  const addEvent = () => {
    if (!form.title.trim()) return;
    const [h, m] = form.time.split(':').map(Number);
    const start = new Date(picked).setHours(h, m, 0, 0);
    p.onEvents([...p.events, {id: uid(), title: form.title.trim(), start, end: start + form.mins * 60000, source: 'local'}]);
    setForm({...form, title: ''});
  };

  return (
    <section className="pane planner">
      <header className="pane-head"><h2><Icon name="calendar" size={20} /> Planner</h2></header>
      <div className="seg four">
        {([['today', 'Today'], ['calendar', 'Calendar'], ['tasks', 'Tasks'], ['clients', 'Clients']] as const).map(([k, l]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>

      {tab === 'today' && (
        <div className="scroll">
          <div className="card briefing">
            <div className="between"><b>Briefing</b><button className="icon-btn" onClick={refresh} title="Refresh"><Icon name="refresh" size={16} /></button></div>
            {loading && <small className="muted">Loading…</small>}
            {!loading && !p.city && <small className="muted">Add your city in Settings for the weather.</small>}
            {brief?.weather && <p>{brief.weather}</p>}
            {brief?.news?.map(n => <p key={n} className="news">• {n}</p>)}
            {!loading && brief && !brief.news.length && !brief.weather && <small className="muted">Offline. Live info needs the internet.</small>}
          </div>
          <input className="field" placeholder="Quick add: “remind me to call mum at 6 pm”" value={quick} onChange={e => setQuick(e.target.value)}
            onKeyDown={e => {if (e.key === 'Enter' && quick.trim()) {p.onAsk(quick.trim()); setQuick('');}}} />
          {groups.map(([d, items]) => (
            <div key={d}>
              <h4>{d}</h4>
              {items.map(i => (
                <div key={i.key} className="row agenda">
                  <span className="when">{i.allDay ? 'All day' : time(i.at)}</span>
                  <div className="grow"><b>{i.title}</b><span className={`tag ${i.kind}`}>{i.kind === 'event' ? 'Calendar' : i.daily ? 'Reminder · every day' : 'Reminder'}</span></div>
                </div>
              ))}
            </div>
          ))}
          {!groups.length && <div className="empty"><p>Nothing coming up.</p><small>Say “remind me to stretch in 30 minutes”.</small></div>}
        </div>
      )}

      {tab === 'calendar' && (
        <div className="scroll">
          <div className="between month">
            <button className="icon-btn" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><Icon name="back" size={16} /></button>
            <b>{month.toLocaleDateString('en-IN', {month: 'long', year: 'numeric'})}</b>
            <button className="icon-btn" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><Icon name="next" size={16} /></button>
          </div>
          <div className="grid">
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <span key={i} className="dow">{d}</span>)}
            {cells.map(d => (
              <button key={+d} className={`day ${d.getMonth() !== month.getMonth() ? 'out' : ''} ${+d === today ? 'today' : ''} ${+d === picked ? 'picked' : ''}`} onClick={() => setPicked(+d)}>
                {d.getDate()}{!!dots.get(+d) && <i />}
              </button>
            ))}
          </div>
          <h4>{dayName(picked)}</h4>
          {dayItems.map(i => (
            <div key={i.key} className="row agenda">
              <span className="when">{i.allDay ? 'All day' : time(i.at)}</span>
              <div className="grow"><b>{i.title}</b><span className={`tag ${i.kind}`}>{i.kind === 'event' ? 'Calendar' : 'Reminder'}</span></div>
              {i.kind === 'event' && <button className="icon-btn" onClick={() => p.onEvents(p.events.filter(e => e.id !== i.key))} title="Delete"><Icon name="trash" size={15} /></button>}
              {i.kind === 'reminder' && <button className="icon-btn" onClick={() => p.onReminders(p.reminders.filter(r => r.id + i.at !== i.key && r.id !== i.key))} title="Delete"><Icon name="trash" size={15} /></button>}
            </div>
          ))}
          {!dayItems.length && <small className="muted">Nothing on this day.</small>}
          <div className="card form">
            <input className="field" placeholder="New event title" value={form.title} onChange={e => setForm({...form, title: e.target.value})} onKeyDown={e => e.key === 'Enter' && addEvent()} />
            <div className="two">
              <input className="field" type="time" value={form.time} onChange={e => setForm({...form, time: e.target.value})} />
              <select className="field" value={form.mins} onChange={e => setForm({...form, mins: Number(e.target.value)})}>
                {[15, 30, 60, 90, 120].map(m => <option key={m} value={m}>{m} min</option>)}
              </select>
            </div>
            <button className="btn primary" onClick={addEvent}><Icon name="plus" size={16} /> Add to {dayName(picked).toLowerCase()}</button>
            <button className="btn" onClick={p.onImport}><Icon name="upload" size={16} /> Import .ics calendar</button>
          </div>
        </div>
      )}

      {tab === 'tasks' && (
        <div className="scroll">
          <input className="field" placeholder="Add a task and press Enter" value={task} onChange={e => setTask(e.target.value)}
            onKeyDown={e => {if (e.key === 'Enter' && task.trim()) {p.onTasks([...p.tasks, {id: uid(), title: task.trim(), done: false}]); setTask('');}}} />
          {[...p.tasks].sort((a, b) => Number(a.done) - Number(b.done)).map(t => (
            <div key={t.id} className={`row task ${t.done ? 'done' : ''}`}>
              <button className="check" onClick={() => p.onTasks(p.tasks.map(x => (x.id === t.id ? {...x, done: !x.done} : x)))} aria-label="Toggle done">{t.done && <Icon name="check" size={14} />}</button>
              <span className="grow">{t.title}</span>
              <button className="icon-btn" onClick={() => p.onTasks(p.tasks.filter(x => x.id !== t.id))} title="Delete"><Icon name="trash" size={15} /></button>
            </div>
          ))}
          {!p.tasks.length && <div className="empty"><p>No tasks.</p><small>Say “add task finish homework”.</small></div>}
        </div>
      )}

      {tab === 'clients' && (
        <div className="scroll">
          <input className="field" placeholder="Add clients (names, comma separated)" value={clientName} onChange={e => setClientName(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && clientName.trim()) {
                const names = clientName.split(/\s*,\s*/).filter(Boolean).map(n => n.replace(/\b\w/g, c => c.toUpperCase()));
                p.onClients([...p.clients, ...names.filter(n => !p.clients.some(c => c.name.toLowerCase() === n.toLowerCase())).map(name => ({id: uid(), name, notes: [], last: Date.now()}))]);
                setClientName('');
              }
            }} />
          {p.clients.map(c => {
            const d = quietDays(c);
            const state = d > 30 ? ['Quiet', 'bad'] : d > 7 ? ['Cooling', 'warn'] : ['Active', 'good'];
            return (
              <div key={c.id} className="card client">
                <div className="between" onClick={() => setOpen(open === c.id ? null : c.id)} role="button">
                  <div><b>{c.name}</b><small className="block muted">{c.notes.length} notes · {d} days since contact</small></div>
                  <span className={`tag ${state[1]}`}>{state[0]}</span>
                </div>
                {open === c.id && (
                  <div className="notes">
                    {c.notes.map((n, i) => <p key={i}>• {n}</p>)}
                    <input className="field" placeholder="Add a note and press Enter" value={note} onChange={e => setNote(e.target.value)}
                      onKeyDown={e => {if (e.key === 'Enter' && note.trim()) {p.onClients(p.clients.map(x => (x.id === c.id ? {...x, notes: [...x.notes, note.trim()], last: Date.now()} : x))); setNote('');}}} />
                    <div className="two">
                      <button className="btn" onClick={() => p.onClients(p.clients.map(x => (x.id === c.id ? {...x, last: Date.now()} : x)))}>Contacted today</button>
                      <button className="btn" onClick={() => p.onAsk(`Write a short friendly follow-up message to ${c.name}. Notes: ${c.notes.join('; ')}`)}>Draft follow-up</button>
                    </div>
                    <button className="btn danger" onClick={() => p.onClients(p.clients.filter(x => x.id !== c.id))}><Icon name="trash" size={14} /> Remove</button>
                  </div>
                )}
              </div>
            );
          })}
          {!p.clients.length && <div className="empty"><p>No clients yet.</p><small>Say “add client Luna Bakery”.</small></div>}
        </div>
      )}
    </section>
  );
}
