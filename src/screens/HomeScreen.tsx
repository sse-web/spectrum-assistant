import React, {useEffect, useState} from 'react';
import {ScrollView, Text, View} from 'react-native';
import Orb from '../components/Orb';
import Wave from '../components/Wave';
import {Card, Chip, useUI} from '../components/ui';
import {loadClients} from '../services/clients';
import {loadTasks} from '../services/commands';
import {load} from '../services/reminders';
import type {useAssistant} from '../useAssistant';

const QUICK = ["What's my timetable?", 'Free slots tomorrow', 'News today', 'Open YouTube'];

export default function HomeScreen({a, go}: {a: ReturnType<typeof useAssistant>; go: (t: string) => void}) {
  const {s, t} = useUI();
  const [n, setN] = useState({r: 0, t: 0, c: 0});
  useEffect(() => {
    Promise.all([load(), loadTasks(), loadClients()]).then(([r, tk, c]) => setN({r: r.length, t: tk.length, c: c.length}));
  }, [a.turns, a.phase]);

  const h = new Date().getHours();
  const last = a.reply || a.turns[a.turns.length - 1]?.response;
  const busy = a.phase !== 'idle';
  const tiles: [string, number, string, string][] = [
    ['REMINDERS', n.r, t.accent, 'Tasks'], ['TASKS', n.t, t.violet, 'Tasks'], ['CLIENTS', n.c, t.warm, 'Clients'],
  ];
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{paddingBottom: 110}}>
      <View style={{flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6}}>
        <View>
          <Text style={s.small}>{h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'}</Text>
          <Text style={{color: t.text, fontSize: 32, fontWeight: '600'}}>{a.name}</Text>
        </View>
        <Chip label={a.wake ? '● Wake word on' : '○ Wake word off'} on={a.wake} onPress={a.toggleWake} />
      </View>
      {a.cont && (
        <View style={{alignSelf: 'center', marginTop: 10}}>
          <Chip on label="● COMMAND MODE · say “end” to stop" />
        </View>
      )}
      <Orb phase={a.phase} rms={a.rms} onPress={a.press} />
      <Wave active={a.phase === 'listening' || a.phase === 'speaking'} rms={a.rms} />
      <Text style={{color: a.heard ? t.textSoft : t.dim, textAlign: 'center', fontSize: 15, marginTop: 6, marginBottom: 18, paddingHorizontal: 10}}>
        {a.heard ? `“${a.heard}”` : a.note}
      </Text>
      {!!last && (
        <Card title="SPECTRUM · TAP TO OPEN CHAT" onPress={() => go('Chat')}>
          <Text style={s.text} numberOfLines={4}>{last}</Text>
        </Card>
      )}
      <View style={{flexDirection: 'row', gap: 10}}>
        {tiles.map(([k, v, c, to]) => (
          <View key={k} style={{flex: 1}}>
            <Card title={k} onPress={() => go(to)}>
              <Text style={{color: c, fontSize: 26, fontWeight: '600'}}>{v}</Text>
            </Card>
          </View>
        ))}
      </View>
      <View style={[s.seg, busy && {opacity: 0.45}]}>
        {QUICK.map(q => <Chip key={q} label={q} onPress={() => !busy && a.ask(q)} />)}
      </View>
    </ScrollView>
  );
}
