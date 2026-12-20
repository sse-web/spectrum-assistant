import React, {useEffect, useRef, useState} from 'react';
import {Pressable, Text, TextInput, View} from 'react-native';
import {WebView} from 'react-native-webview';
import {Tag, useUI} from './ui';
import {Client, daysQuiet, loadClients} from '../services/clients';

export default function City({ask, go, refresh}: {ask: (q: string) => void; go?: (t: string) => void; refresh?: string}) {
  const {s, t} = useUI();
  const [clients, setClients] = useState<Client[]>([]);
  const [picked, setPicked] = useState<Client | null>(null);
  const [review, setReview] = useState('');
  const webRef = useRef<WebView>(null);
  const ready = useRef(false);

  useEffect(() => {
    loadClients().then(setClients);
  }, [refresh]);

  const data = JSON.stringify(clients.map(c => ({name: c.name, notes: c.notes.length, days: daysQuiet(c)})));
  const sync = () => {
    if (!ready.current) return;
    webRef.current?.injectJavaScript(`window.setTheme && window.setTheme(${t.dark}); window.setClients && window.setClients(${data}); true;`);
  };
  useEffect(sync, [data, t.dark]);

  const runDraft = (prompt: string) => {
    ask(prompt);
    go?.('Chat');
  };
  const status = (c: Client) => {
    const d = daysQuiet(c);
    return d > 30
      ? {label: `Quiet ${d} days`, color: t.danger, bg: t.dark ? 'rgba(248,113,113,0.16)' : 'rgba(185,28,28,0.1)'}
      : d > 7
      ? {label: 'Cooling', color: t.warm, bg: t.dark ? 'rgba(251,191,36,0.15)' : 'rgba(180,83,9,0.1)'}
      : {label: 'Active', color: t.accent, bg: t.accentSoft};
  };
  const primary = (label: string, press: () => void) => (
    <Pressable onPress={press} style={s.button}>
      <Text style={{color: t.onPrimary, textAlign: 'center', fontWeight: '600'}}>{label}</Text>
    </Pressable>
  );

  return (
    <View>
      <View style={{height: 290, borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: t.border, backgroundColor: t.surface}}>
        <WebView
          ref={webRef}
          source={{uri: 'file:///android_asset/city.html'}}
          originWhitelist={['*']}
          javaScriptEnabled
          allowFileAccess
          allowFileAccessFromFileURLs
          allowUniversalAccessFromFileURLs
          nestedScrollEnabled
          style={{backgroundColor: 'transparent'}}
          onLoadEnd={() => {
            ready.current = true;
            sync();
          }}
          onMessage={e => setPicked(clients.find(c => c.name === e.nativeEvent.data) ?? null)}
        />
      </View>
      <View style={{flexDirection: 'row', gap: 16, marginVertical: 12, paddingHorizontal: 2}}>
        {([['Recent', t.accent], ['Cooling', t.warm], ['Quiet', t.danger]] as const).map(([l, c]) => (
          <Text key={l} style={s.small}><Text style={{color: c}}>● </Text>{l}</Text>
        ))}
        <Text style={s.small}>Taller = more notes</Text>
      </View>

      {!clients.length && <Text style={s.small}>No clients yet. Say “Add client Luna Bakery”.</Text>}
      {clients.map(cl => {
        const st = status(cl);
        return (
          <Pressable key={cl.name} style={[s.card, {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'}]} onPress={() => setPicked(cl)}>
            <View style={{flex: 1}}>
              <Text style={{color: t.text, fontSize: 15, fontWeight: '500'}}>{cl.name}</Text>
              <Text style={s.small}>{`${cl.notes.length} notes · ${daysQuiet(cl)} days since contact`}</Text>
            </View>
            <Tag label={st.label} color={st.color} bg={st.bg} />
          </Pressable>
        );
      })}

      {picked && (
        <View style={s.card}>
          <Text style={{color: t.text, fontSize: 16, fontWeight: '600'}}>{picked.name}</Text>
          <Text style={[s.small, {marginVertical: 6}]}>{picked.notes.join('\n') || 'No notes yet'}</Text>
          {primary('Draft follow-up', () => runDraft(`Write a short friendly follow-up message to ${picked.name}. Notes: ${picked.notes.join('; ')}`))}
          {primary('Draft welcome', () => runDraft(`Write a short warm welcome message to ${picked.name}.`))}
        </View>
      )}

      <Text style={s.h3}>Review reply</Text>
      <TextInput value={review} onChangeText={setReview} multiline placeholder="Paste a customer review…" placeholderTextColor={t.dim}
        style={[s.input, {borderRadius: 16, padding: 12, minHeight: 72, textAlignVertical: 'top'}]} />
      {primary('Draft review reply', () => {
        if (review.trim()) runDraft(`Write a warm, honest reply to this customer review: ${review.trim()}`);
      })}
    </View>
  );
}
