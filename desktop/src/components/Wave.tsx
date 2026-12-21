import React from 'react';

const BASE = [6, 12, 22, 30, 18, 34, 40, 26, 14, 32, 38, 22, 12, 28, 36, 20, 10, 24, 30, 14, 8];

export default function Wave({active, level}: {active: boolean; level: number}) {
  return (
    <div className={`wave ${active ? 'live' : ''}`} aria-hidden="true">
      {BASE.map((h, i) => (
        <span key={i} style={{height: active ? Math.max(4, h * (0.3 + level * 0.9)) : 5, animationDelay: `${i * 70}ms`}} />
      ))}
    </div>
  );
}
