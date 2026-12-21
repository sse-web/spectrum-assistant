import React from 'react';
import type {Phase} from '../hooks/useVoice';

export default function Orb({phase, level, size = 180, onClick}: {phase: Phase; level: number; size?: number; onClick?: () => void}) {
  const scale = phase === 'listening' ? 1 + level * 0.22 : 1;
  const label = phase === 'idle' ? 'Talk' : phase === 'listening' ? 'Listening' : phase === 'transcribing' ? 'Hearing' : phase === 'thinking' ? 'Thinking' : 'Speaking';
  return (
    <button className={`orb ${phase}`} style={{width: size, height: size}} onClick={onClick} aria-label={`${label}. Click to talk`}>
      <i className="halo" />
      <i className="ring r1" />
      <i className="ring r2" />
      <i className="core" style={{transform: `scale(${scale})`}}>
        {size >= 120 && <span>{label}</span>}
      </i>
    </button>
  );
}
