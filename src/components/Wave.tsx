import React, {useEffect, useState} from 'react';
import {View} from 'react-native';
import {useTheme} from '../theme';

const BASE = [6, 12, 22, 30, 18, 34, 40, 26, 14, 32, 38, 22, 12, 28, 36, 20, 10, 24, 30, 14, 8];

// A small voice wave: calm when idle, moving with your voice level while listening or speaking.
export default function Wave({active, rms}: {active: boolean; rms: number}) {
  const t = useTheme();
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setTick(x => x + 1), 120);
    return () => clearInterval(id);
  }, [active]);
  return (
    <View style={{flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, height: 44}}>
      {BASE.map((h, i) => {
        const live = active ? (0.35 + Math.max(rms, 0.25)) * (0.55 + 0.45 * Math.abs(Math.sin(tick * 0.9 + i * 1.3))) : 0.22;
        return <View key={i} style={{width: 4, borderRadius: 2, height: Math.max(4, h * live), backgroundColor: i % 3 ? t.accent : t.violet, opacity: active ? 1 : 0.55}} />;
      })}
    </View>
  );
}
