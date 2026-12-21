import React, {useEffect, useMemo, useRef, useState} from 'react';
import type {Client} from '../../shared/types';

type Props = {
  clients: Client[];
  onScanQuiet: () => Promise<void>;
  onAddClient: (c: Client) => void;
};

const daysSince = (ts: number) => Math.max(0, Math.floor((Date.now() - ts) / 86_400_000));
const statusOf = (c: Client): 'active' | 'cooling' | 'quiet' => {
  const d = daysSince(c.lastContactAt);
  if (d >= 30) return 'quiet';
  if (d >= 14) return 'cooling';
  return 'active';
};

export default function CityPane({clients, onScanQuiet, onAddClient}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [selectedId, setSelectedId] = useState<string>(clients[0]?.id ?? '');
  const [scanning, setScanning] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCompany, setNewCompany] = useState('');
  const [newService, setNewService] = useState('');
  const hitBoxes = useRef<Array<{id: string; x: number; y: number; w: number; h: number}>>([]);

  const selected = useMemo(() => clients.find(c => c.id === selectedId) ?? clients[0], [clients, selectedId]);
  const quietCount = clients.filter(c => statusOf(c) === 'quiet').length;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(600, rect.width * dpr);
    canvas.height = Math.max(420, rect.height * dpr);
    ctx.scale(dpr, dpr);

    const W = rect.width;
    const H = rect.height;

    ctx.clearRect(0, 0, W, H);

    // Subtle futuristic perspective grid floor
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.10)';
    ctx.lineWidth = 1;
    const cols = 6;
    const rows = Math.max(3, Math.ceil(clients.length / cols));
    const originX = W * 0.5;
    const originY = H * 0.32;
    const tileW = Math.min(72, W / (cols * 1.9));
    const tileH = tileW * 0.48;

    const iso = (c: number, r: number) => ({
      x: originX + (c - r) * tileW,
      y: originY + (c + r) * tileH,
    });

    for (let r = 0; r <= rows; r++) {
      const a = iso(0, r);
      const b = iso(cols, r);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    for (let c = 0; c <= cols; c++) {
      const a = iso(c, 0);
      const b = iso(c, rows);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    // Draw glowing 3D towers back-to-front
    const boxes: Array<{id: string; x: number; y: number; w: number; h: number}> = [];
    clients.forEach((client, idx) => {
      const c = idx % cols;
      const r = Math.floor(idx / cols);
      const base = iso(c + 0.5, r + 0.5);
      const towerH = 26 + client.activityScore * 1.35;
      const bw = tileW * 0.44;
      const bh = tileH * 0.44;
      const st = statusOf(client);
      const isSel = client.id === selected?.id;

      const palette =
        st === 'active'
          ? {top: '#38bdf8', left: '#0c4a6e', right: '#082f49', glow: 'rgba(56,189,248,0.55)'}
          : st === 'cooling'
          ? {top: '#f59e0b', left: '#78350f', right: '#451a03', glow: 'rgba(245,158,11,0.5)'}
          : {top: '#f43f5e', left: '#7f1d1d', right: '#450a0a', glow: 'rgba(244,63,94,0.65)'};

      ctx.save();
      ctx.shadowColor = palette.glow;
      ctx.shadowBlur = isSel ? 24 : 10;

      // Left face
      ctx.fillStyle = palette.left;
      ctx.beginPath();
      ctx.moveTo(base.x - bw, base.y);
      ctx.lineTo(base.x, base.y + bh);
      ctx.lineTo(base.x, base.y + bh - towerH);
      ctx.lineTo(base.x - bw, base.y - towerH);
      ctx.closePath();
      ctx.fill();

      // Right face
      ctx.fillStyle = palette.right;
      ctx.beginPath();
      ctx.moveTo(base.x + bw, base.y);
      ctx.lineTo(base.x, base.y + bh);
      ctx.lineTo(base.x, base.y + bh - towerH);
      ctx.lineTo(base.x + bw, base.y - towerH);
      ctx.closePath();
      ctx.fill();

      // Top glowing roof
      ctx.fillStyle = palette.top;
      ctx.beginPath();
      ctx.moveTo(base.x, base.y - bh - towerH);
      ctx.lineTo(base.x + bw, base.y - towerH);
      ctx.lineTo(base.x, base.y + bh - towerH);
      ctx.lineTo(base.x - bw, base.y - towerH);
      ctx.closePath();
      ctx.fill();

      if (isSel) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();

      // Label above selected or quiet tower
      if (isSel || st === 'quiet') {
        ctx.fillStyle = isSel ? '#f8fafc' : '#fda4af';
        ctx.font = isSel ? '600 11px Inter, system-ui, sans-serif' : '500 10px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(client.company, base.x, base.y - bh - towerH - 8);
      }

      boxes.push({id: client.id, x: base.x - bw, y: base.y - bh - towerH, w: bw * 2, h: towerH + bh * 2});
    });

    hitBoxes.current = boxes.reverse();
  }, [clients, selected]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const hit = hitBoxes.current.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    if (hit) setSelectedId(hit.id);
  };

  const triggerScan = async () => {
    setScanning(true);
    await onScanQuiet();
    setScanning(false);
    const coldest = [...clients].sort((a, b) => a.lastContactAt - b.lastContactAt)[0];
    if (coldest) setSelectedId(coldest.id);
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCompany.trim()) return;
    onAddClient({
      id: `cl_${Date.now().toString(36)}`,
      name: newName.trim() || 'Primary Contact',
      company: newCompany.trim(),
      service: newService.trim() || 'Retainer',
      activityScore: 72,
      lastContactAt: Date.now(),
      notes: ['Added to local Client City'],
    });
    setNewName('');
    setNewCompany('');
    setNewService('');
  };

  return (
    <div className="split-grid">
      <section className="hud-panel city-canvas-panel">
        <div className="panel-head">
          <span className="panel-label">SPECTRUM CITY · 3D CLIENT SKYLINE ({clients.length} TOWERS)</span>
          <div className="legend">
            <span className="leg cyan">● Active</span>
            <span className="leg amber">● Cooling</span>
            <span className="leg red">● Quiet ({quietCount})</span>
            <button type="button" className="primary-btn small" onClick={triggerScan} disabled={scanning}>
              {scanning ? 'Scanning…' : 'Scan Quiet Clients & Draft'}
            </button>
          </div>
        </div>

        <canvas ref={canvasRef} className="city-canvas" onClick={handleCanvasClick} />

        <div className="city-strip">
          {clients.map(c => (
            <button
              key={c.id}
              type="button"
              className={`tower-chip ${statusOf(c)} ${c.id === selected?.id ? 'sel' : ''}`}
              onClick={() => setSelectedId(c.id)}
            >
              {c.company} · {daysSince(c.lastContactAt)}d
            </button>
          ))}
        </div>
      </section>

      <section className="hud-panel city-detail">
        <div className="panel-head">
          <span className="panel-label">CLIENT DOSSIER · SECOND BRAIN</span>
          {selected && <span className={`slot-pill pill-${statusOf(selected) === 'active' ? 'free' : statusOf(selected) === 'cooling' ? 'busy' : 'quiet'}`}>{statusOf(selected).toUpperCase()}</span>}
        </div>

        {selected && (
          <div className="detail-body">
            <h3>{selected.company}</h3>
            <p className="muted">{selected.name} · {selected.service} · Last contact {daysSince(selected.lastContactAt)} days ago</p>

            <div className="sub-label">NOTES</div>
            <ul className="note-list">
              {selected.notes.map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ul>

            <div className="sub-label">DRAFTED FOLLOW-UP (HELD FOR REVIEW — NEVER AUTO-SENT)</div>
            <div className="draft-card">
              {selected.draftFollowUp ? (
                <p>{selected.draftFollowUp}</p>
              ) : (
                <p className="muted">No draft yet. Click “Scan Quiet Clients & Draft” to generate personalized check-ins for your coldest clients.</p>
              )}
            </div>
          </div>
        )}

        <form className="mini-form" onSubmit={handleAdd}>
          <div className="sub-label">ADD CLIENT TOWER</div>
          <input placeholder="Company (e.g. Harbor Dental)" value={newCompany} onChange={e => setNewCompany(e.target.value)} />
          <div className="row-2">
            <input placeholder="Contact Name" value={newName} onChange={e => setNewName(e.target.value)} />
            <input placeholder="Service" value={newService} onChange={e => setNewService(e.target.value)} />
          </div>
          <button type="submit" className="ghost-btn">Add to City</button>
        </form>
      </section>
    </div>
  );
}
