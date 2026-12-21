import React from 'react';
import {Pressable, ScrollView, Text, View} from 'react-native';
import {Tag, useUI} from '../components/ui';

export type MorePage = 'Command' | 'Skills' | 'Store' | 'Settings' | 'Help';

export default function MoreScreen({open, onSetup, locked}: {open: (p: MorePage) => void; onSetup: () => void; locked: number}) {
  const {s, t} = useUI();
  const rows: {glyph: string; title: string; sub: string; press: () => void; badge?: string}[] = [
    {glyph: '⌘', title: 'Command Center & Call Prep', sub: 'Live KPIs, 0 B cloud telemetry & 30-min focus timer', press: () => open('Command')},
    {glyph: '⚡', title: 'Self-Writing Skills', sub: 'Write and test sandboxed JavaScript skills offline', press: () => open('Skills')},
    {glyph: '↓', title: 'Language store', sub: 'Download languages, speech models and voices', press: () => open('Store')},
    {glyph: '≡', title: 'Settings', sub: 'Appearance, voice, personality, speed and privacy', press: () => open('Settings')},
    {glyph: '✓', title: 'Permissions and setup', sub: 'Choose what Spectrum may use', press: onSetup, badge: locked ? `${locked} locked` : undefined},
    {glyph: '?', title: 'What can I say?', sub: 'Example commands to try', press: () => open('Help')},
  ];
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{paddingBottom: 110}}>
      <Text style={s.title}>Agent OS & More</Text>
      {rows.map(r => (
        <Pressable key={r.title} style={[s.card, {flexDirection: 'row', alignItems: 'center', gap: 14}]} onPress={r.press}>
          <View style={{width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: t.accentSoft}}>
            <Text style={{color: t.accent, fontSize: 20, fontWeight: '600'}}>{r.glyph}</Text>
          </View>
          <View style={{flex: 1}}>
            <Text style={{color: t.text, fontSize: 16, fontWeight: '500'}}>{r.title}</Text>
            <Text style={s.small}>{r.sub}</Text>
          </View>
          {!!r.badge && <Tag label={r.badge} color={t.warm} bg={t.dark ? 'rgba(251,191,36,0.15)' : 'rgba(180,83,9,0.1)'} />}
          <Text style={{color: t.dim, fontSize: 22}}>›</Text>
        </Pressable>
      ))}
      <View style={[s.card, {marginTop: 8}]}>
        <Text style={[s.small, {letterSpacing: 1}]}>RUNNING ON THIS PHONE · 100% OFFLINE</Text>
        <Text style={{color: t.textSoft, fontSize: 14, marginTop: 6}}>Qwen brain · Kokoro voice · Whisper ears</Text>
        <Text style={s.small}>No accounts. No API keys. 0 bytes sent to cloud.</Text>
      </View>
    </ScrollView>
  );
}
