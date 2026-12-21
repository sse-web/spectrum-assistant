import React, {useState} from 'react';
import type {Data, SystemMetrics} from '../../shared/types';

type Props = {
  data: Data;
  metrics: SystemMetrics;
  onToggleTask: (id: string) => void;
};

const fmtHour = (ts: number) => {
  const h = new Date(ts).getHours();
  return `${h % 12 === 0 ? 12 : h % 12}:00 ${h >= 12 ? 'PM' : 'AM'}`;
};

export default function CommandCenterPane({data, metrics, onToggleTask}: Props) {
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<Array<{id: string; title: string; snippet: string; score: number}>>([]);

  const booked = data.events.filter(e => e.status === 'booked').length;
  const drafts = data.clients.filter(c => !!c.draftFollowUp).length;
  const openTasks = data.tasks.filter(t => !t.done).length;

  const runSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return setHits([]);
    const res = await window.spectrum.memory.search(query.trim());
    setHits(res);
  };

  return (
    <div className="cmd-layout">
      <div className="kpi-row">
        <div className="kpi-card">
          <span className="kpi-label">CLIENTS INDEXED</span>
          <span className="kpi-val cyan">{data.clients.length}</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">LEADS (30 DAYS)</span>
          <span className="kpi-val">{data.leadsThisMonth.toLocaleString()}</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">CALLS BOOKED</span>
          <span className="kpi-val green">{booked}</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">DRAFTS READY</span>
          <span className="kpi-val amber">{drafts}</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">SKILLS WRITTEN</span>
          <span className="kpi-val">{data.skills.length}</span>
        </div>
        <div className="kpi-card zero-cloud">
          <span className="kpi-label">SENT TO CLOUD</span>
          <span className="kpi-val green">{metrics.cloudBytes} B</span>
        </div>
      </div>

      <div className="cmd-grid">
        <section className="hud-panel">
          <div className="panel-head">
            <span className="panel-label">ACTIVITY FEED</span>
            <span className="muted-tag">LIVE LOCAL LOG</span>
          </div>
          <div className="feed-list">
            {data.activity.map(a => (
              <div key={a.id} className="feed-item">
                <span className={`feed-tag tag-${a.kind}`}>{a.kind.toUpperCase()}</span>
                <span className="feed-text">{a.text}</span>
                <span className="feed-time">{new Date(a.at).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="hud-panel">
          <div className="panel-head">
            <span className="panel-label">TOMORROW’S SCHEDULE & TASKS ({openTasks} OPEN)</span>
          </div>
          <div className="mini-schedule">
            {data.events.map(ev => (
              <div key={ev.id} className={`slot-row slot-${ev.status}`}>
                <span className="slot-time">{fmtHour(ev.start)}</span>
                <span className="slot-title">{ev.title}</span>
                <span className={`slot-pill pill-${ev.status}`}>{ev.status.toUpperCase()}</span>
              </div>
            ))}
          </div>
          <div className="sub-label">OPEN TASKS</div>
          <div className="task-list">
            {data.tasks.map(t => (
              <label key={t.id} className={`task-row ${t.done ? 'done' : ''}`}>
                <input type="checkbox" checked={t.done} onChange={() => onToggleTask(t.id)} />
                <span>{t.title}</span>
              </label>
            ))}
          </div>
        </section>

        <section className="hud-panel">
          <div className="panel-head">
            <span className="panel-label">SECOND BRAIN · VECTOR SEARCH</span>
            <span className="muted-tag">LOCAL EMBEDDINGS</span>
          </div>
          <form className="command-bar" onSubmit={runSearch}>
            <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search clients, notes, playbooks…" />
            <button type="submit" className="primary-btn small">Search</button>
          </form>
          <div className="search-hits">
            {hits.length ? (
              hits.map(h => (
                <div key={h.id} className="draft-card">
                  <strong>{h.title}</strong>
                  <p className="muted small">{h.snippet}</p>
                </div>
              ))
            ) : (
              <p className="muted small">Try searching “Peak Roofing”, “Luna Bakery”, or “quiet clients”.</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
