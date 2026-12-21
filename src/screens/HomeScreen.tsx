import React, {useEffect, useState} from 'react';
import {Pressable, ScrollView, Text, View} from 'react-native';
import Orb from '../components/Orb';
import Wave from '../components/Wave';
import {Card, Chip, Tag, useUI} from '../components/ui';
import {loadClients} from '../services/clients';
import {loadTasks} from '../services/commands';
import {load} from '../services/reminders';
import {loadSkills} from '../services/skills';
import type {useAssistant} from '../useAssistant';

const QUICK = ['Free slots tomorrow', 'Who has gone quiet?', "What's my timetable?", 'News today'];

export default function HomeScreen({
  a,
  go,
  openAgentPage,
}: {
  a: ReturnType<typeof useAssistant>;
  go: (t: string) => void;
  openAgentPage?: (p: 'Skills' | 'Command') => void;
}) {
  const {s, t} = useUI();
  const [n, setN] = useState({r: 0, t: 0, c: 0, sk: 1});

  useEffect(() => {
    Promise.all([load(), loadTasks(), loadClients(), loadSkills()]).then(([r, tk, c, sk]) =>
      setN({r: r.length, t: tk.length, c: c.length, sk: sk.length}),
    );
  }, [a.turns, a.phase]);

  const last = a.reply || a.turns[a.turns.length - 1]?.response;
  const busy = a.phase !== 'idle';
  const earHot = a.phase === 'listening';
  const brainHot = a.phase === 'thinking';
  const voiceHot = a.phase === 'speaking';

  const pipeStyle = (hot: boolean, color: string) => ({
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: hot ? color : t.border,
    backgroundColor: hot ? (t.dark ? 'rgba(56,189,248,0.16)' : 'rgba(2,132,199,0.1)') : t.surface,
    alignItems: 'center' as const,
  });

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{paddingBottom: 110}}>
      {/* Top Offline Telemetry HUD (mirrors desktop Agent OS) */}
      <View style={[s.card, {paddingVertical: 10, marginTop: 4, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'}]}>
        <View style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
          <View style={{width: 8, height: 8, borderRadius: 4, backgroundColor: t.good}} />
          <View>
            <Text style={{color: t.text, fontSize: 13, fontWeight: '700', letterSpacing: 0.5}}>SPECTRUM AGENT OS</Text>
            <Text style={s.small}>100% offline · on-device</Text>
          </View>
        </View>
        <Tag label="CLOUD CALLS 0" color={t.good} bg="rgba(16,185,129,0.16)" />
      </View>

      <View style={{flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4}}>
        <Text style={{color: t.text, fontSize: 22, fontWeight: '700'}}>{`Hi, ${a.name}`}</Text>
        <Chip label={a.wake ? '● Wake word on' : '○ Wake word off'} on={a.wake} onPress={a.toggleWake} />
      </View>

      {a.cont && (
        <View style={{alignSelf: 'center', marginTop: 6}}>
          <Chip on label="● COMMAND MODE · say “end” to stop" />
        </View>
      )}

      {/* Live Voice Orb & Waveform */}
      <Orb phase={a.phase} rms={a.rms} onPress={a.press} />
      <Wave active={a.phase === 'listening' || a.phase === 'speaking'} rms={a.rms} />

      {/* Live Pipeline Bar: EAR Whisper — BRAIN Qwen — VOICE Kokoro */}
      <View style={{flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, marginBottom: 12}}>
        <View style={pipeStyle(earHot, t.danger)}>
          <Text style={{color: earHot ? t.danger : t.dim, fontSize: 9, fontWeight: '700', letterSpacing: 1}}>EAR</Text>
          <Text style={{color: t.text, fontSize: 11, fontWeight: '700'}}>Whisper</Text>
        </View>
        <View style={pipeStyle(brainHot, t.accent)}>
          <Text style={{color: brainHot ? t.accent : t.dim, fontSize: 9, fontWeight: '700', letterSpacing: 1}}>BRAIN</Text>
          <Text style={{color: t.text, fontSize: 11, fontWeight: '700'}}>Qwen</Text>
        </View>
        <View style={pipeStyle(voiceHot, t.good)}>
          <Text style={{color: voiceHot ? t.good : t.dim, fontSize: 9, fontWeight: '700', letterSpacing: 1}}>VOICE</Text>
          <Text style={{color: t.text, fontSize: 11, fontWeight: '700'}}>Kokoro</Text>
        </View>
      </View>

      {/* Live Whisper Transcript Bubble */}
      <View style={[s.card, {borderColor: a.heard ? t.danger : t.border}]}>
        <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4}}>
          <Text style={{color: a.heard ? t.danger : t.dim, fontSize: 10, fontWeight: '700', letterSpacing: 1}}>LIVE TRANSCRIPT</Text>
          <Text style={{color: t.dim, fontSize: 9, letterSpacing: 0.8}}>HEARD BY LOCAL WHISPER</Text>
        </View>
        <Text style={{color: a.heard ? t.text : t.dim, fontSize: 14}}>{a.heard ? `“${a.heard}”` : a.note}</Text>
      </View>

      {!!last && (
        <Card title="SPECTRUM · TAP TO OPEN CHAT" onPress={() => go('Chat')}>
          <Text style={[s.text, {fontSize: 14, marginTop: 4}]} numberOfLines={4}>{last}</Text>
        </Card>
      )}

      {/* Agent OS Module Shortcuts (matching Desktop 5 Upgrades) */}
      <View style={{flexDirection: 'row', gap: 8, marginBottom: 4}}>
        <Pressable style={[s.card, {flex: 1, borderColor: t.accent}]} onPress={() => openAgentPage?.('Command')}>
          <Text style={{color: t.accent, fontSize: 10, fontWeight: '700', letterSpacing: 1}}>COMMAND CENTER</Text>
          <Text style={{color: t.text, fontSize: 15, fontWeight: '700', marginTop: 4}}>Call Prep & KPIs</Text>
          <Text style={s.small}>{`${n.c} clients · ${n.t} tasks · 0 B cloud`}</Text>
        </Pressable>
        <Pressable style={[s.card, {flex: 1, borderColor: t.violet}]} onPress={() => openAgentPage?.('Skills')}>
          <Text style={{color: t.violet, fontSize: 10, fontWeight: '700', letterSpacing: 1}}>SELF-WRITING SKILLS</Text>
          <Text style={{color: t.text, fontSize: 15, fontWeight: '700', marginTop: 4}}>{`${n.sk} Active`}</Text>
          <Text style={s.small}>Sandboxed JS runner</Text>
        </Pressable>
      </View>

      <View style={{flexDirection: 'row', gap: 8}}>
        <View style={{flex: 1}}>
          <Card title="REMINDERS" onPress={() => go('Tasks')}>
            <Text style={{color: t.accent, fontSize: 22, fontWeight: '700'}}>{n.r}</Text>
          </Card>
        </View>
        <View style={{flex: 1}}>
          <Card title="3D CITY" onPress={() => go('Clients')}>
            <Text style={{color: t.warm, fontSize: 22, fontWeight: '700'}}>{n.c}</Text>
          </Card>
        </View>
      </View>

      <View style={[s.seg, busy && {opacity: 0.45}]}>
        {QUICK.map(q => <Chip key={q} label={q} onPress={() => !busy && a.ask(q)} />)}
      </View>
    </ScrollView>
  );
}
