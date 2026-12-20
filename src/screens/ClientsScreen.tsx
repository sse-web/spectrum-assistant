import React, {useState} from 'react';
import {ScrollView, Text, TextInput, View} from 'react-native';
import City from '../components/City';
import {Button, Chip, useUI} from '../components/ui';
import {addClients} from '../services/clients';
import type {useAssistant} from '../useAssistant';

export default function ClientsScreen({a, go, refresh}: {a: ReturnType<typeof useAssistant>; go: (t: string) => void; refresh?: string}) {
  const {s, t} = useUI();
  const [typed, setTyped] = useState('');
  const [adding, setAdding] = useState(false);
  const [version, setVersion] = useState(0);
  const add = async () => {
    if (!typed.trim()) return;
    await addClients(typed.split(/\s*(?:,|\band\b)\s*/i));
    setTyped('');
    setAdding(false);
    setVersion(v => v + 1);
  };
  return (
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{paddingBottom: 110}}>
      <View style={{flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'}}>
        <Text style={s.title}>Clients</Text>
        <Chip label={adding ? 'Close' : 'Add'} on={adding} onPress={() => setAdding(!adding)} />
      </View>
      {adding && (
        <View>
          <TextInput style={s.input} value={typed} onChangeText={setTyped} onSubmitEditing={add} autoFocus
            placeholder="Names, separated by commas" placeholderTextColor={t.dim} />
          <Button label="Add clients" onPress={add} />
        </View>
      )}
      <City
        refresh={`${refresh ?? ''}:${version}`}
        go={go}
        ask={q => {
          if (a.phase === 'idle') {
            go('Chat');
            a.ask(q);
          }
        }}
      />
    </ScrollView>
  );
}
