import React, {useEffect, useRef, useState} from 'react';
import {Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import {Tag, useUI} from '../components/ui';
import {LANGS} from '../languages';
import type {useAssistant} from '../useAssistant';

export default function ChatScreen({a}: {a: ReturnType<typeof useAssistant>}) {
  const {s, t} = useUI();
  const [typed, setTyped] = useState('');
  const ref = useRef<ScrollView>(null);
  const [kb, setKb] = useState(false);
  useEffect(() => {
    const on = Keyboard.addListener('keyboardDidShow', () => setKb(true));
    const off = Keyboard.addListener('keyboardDidHide', () => setKb(false));
    return () => {on.remove(); off.remove();};
  }, []);
  const busy = a.phase === 'thinking' || a.phase === 'speaking';

  const submit = () => {
    const q = typed.trim();
    if (!q || a.phase !== 'idle') return;
    a.ask(q);
    setTyped('');
  };

  const me = (text: string, key: string) => (
    <LinearGradient key={key} colors={t.bubbleMe} start={{x: 0, y: 0}} end={{x: 1, y: 1}}
      style={{alignSelf: 'flex-end', maxWidth: '82%', padding: 12, marginTop: 10, borderRadius: 20, borderBottomRightRadius: 6}}>
      <Text selectable style={{color: '#ffffff', fontSize: 15, lineHeight: 21}}>{text}</Text>
    </LinearGradient>
  );
  const bot = (text: string, key: string) =>
    text.startsWith('✓ ') ? (
      <View key={key} style={{alignSelf: 'center', marginTop: 10}}>
        <Tag label={text} color={t.good} bg={t.dark ? 'rgba(52,211,153,0.15)' : 'rgba(4,120,87,0.1)'} />
      </View>
    ) : (
      <View key={key} style={[s.card, {alignSelf: 'flex-start', maxWidth: '84%', marginTop: 10, marginBottom: 0, borderBottomLeftRadius: 6, padding: 12}]}>
        <Text selectable style={{color: t.text, fontSize: 15, lineHeight: 21}}>{text}</Text>
        {text.endsWith('…') && <Text style={[s.small, {marginTop: 4, fontSize: 11}]}>Interrupted · written, not spoken</Text>}
      </View>
    );

  return (
    <KeyboardAvoidingView style={{flex: 1}} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'}}>
        <Text style={s.title}>Chat</Text>
        <View style={s.chip}><Text style={s.chipText}>{LANGS[a.settings.lang]?.name ?? 'English'}</Text></View>
      </View>
      <ScrollView ref={ref} style={{flex: 1}} contentContainerStyle={{paddingBottom: 12}} showsVerticalScrollIndicator={false}
        onContentSizeChange={() => ref.current?.scrollToEnd({animated: true})}>
        {a.turns.length === 0 && !a.heard && !a.reply && (
          <Text style={[s.small, {textAlign: 'center', marginTop: 50, fontSize: 14}]}>Ask Spectrum anything, or tap the orb on Home.</Text>
        )}
        {a.turns.slice(-60).map((x, i) => (
          <View key={i}>{me(x.said, `u${i}`)}{bot(x.response, `r${i}`)}</View>
        ))}
        {!!a.heard && me(a.heard, 'h')}
        {!!a.reply && bot(a.reply, 'p')}
      </ScrollView>
      <View style={[s.card, {flexDirection: 'row', alignItems: 'center', borderRadius: 28, paddingVertical: 6, paddingLeft: 18, paddingRight: 6, marginBottom: kb ? 10 : 96, marginTop: 8}]}>
        <TextInput style={{flex: 1, color: t.text, fontSize: 15, paddingVertical: 8}} value={typed} onChangeText={setTyped}
          placeholder="Type to Spectrum…" placeholderTextColor={t.dim} returnKeyType="send" onSubmitEditing={submit} />
        <Pressable onPress={busy ? a.press : typed.trim() ? submit : a.press}
          style={{width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: busy ? '#be123c' : t.primary}}>
          <Text style={{color: '#fff', fontWeight: '700', fontSize: 12}}>{busy ? 'Stop' : typed.trim() ? 'Send' : 'Talk'}</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
