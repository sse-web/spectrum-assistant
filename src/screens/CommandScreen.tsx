import React, {useEffect, useState} from 'react';
import {ScrollView, Text, View} from 'react-native';
import {Button, Card, Chip, Tag, useUI} from '../components/ui';
import {Client, daysQuiet, loadClients} from '../services/clients';
import {loadTasks} from '../services/commands';
import {load} from '../services/reminders';
import {loadSkills} from '../services/skills';

export default function CommandScreen({refresh, go}: {refresh?: string; go: (tab: string) => void}) {
  const {s, t} = useUI();
  const [clients, setClients] = useState<Client[]>([]);
  const [counts, setCounts] = useState({reminders: 0, tasks: 0, skills: 0});
  const [pickedClient, setPickedClient] = useState<Client | null>(null);
  const [agenda, setAgenda] = useState('');
  const [focusSec, setFocusSec] = useState(0);

  useEffect(() => {
    Promise.all([loadClients(), load(), loadTasks(), loadSkills()]).then(([cl, rem, tk, sk]) => {
      setClients(cl);
      setPickedClient(prev => prev ?? cl[0] ?? null);
      setCounts({reminders: rem.length, tasks: tk.length, skills: sk.length});
    });
  }, [refresh]);

  useEffect(() => {
    if (focusSec <= 0) return;
    const id = setInterval(() => setFocusSec(sec => Math.max(0, sec - 1)), 1000);
    return () => clearInterval(id);
  }, [focusSec > 0]);

  const quietClients = clients.filter(c => daysQuiet(c) >= 30);
  const mm = String(Math.floor(focusSec / 60)).padStart(2, '0');
  const ss = String(focusSec % 60).padStart(2, '0');

  const prepCall = () => {
    const c = pickedClient;
    const target = c ? c.name : 'Client Call';
    const notes = c?.notes.length ? c.notes.map(n => `- ${n}`).join('\n') : '- Review latest goals & milestones';
    setAgenda(
      `SPECTRUM CALL PREP — ${target}\n` +
        `Prepared: ${new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}\n\n` +
        `NOTES FROM SECOND BRAIN:\n${notes}\n\n` +
        `TALKING POINTS:\n- Quick win recap\n- Next 30-day deliverables\n- Lock follow-up date`,
    );
    setFocusSec(30 * 60);
  };

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{paddingBottom: 110}}>
      <View style={{flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'}}>
        <Text style={s.title}>Command Center</Text>
        <Tag label="0 B TO CLOUD" color={t.good} bg="rgba(16,185,129,0.16)" />
      </View>

      <View style={{flexDirection: 'row', gap: 8}}>
        <View style={{flex: 1}}>
          <Card title="CLIENTS" onPress={() => go('Clients')}>
            <Text style={{color: t.accent, fontSize: 24, fontWeight: '700'}}>{clients.length}</Text>
          </Card>
        </View>
        <View style={{flex: 1}}>
          <Card title="QUIET (30d+)" onPress={() => go('Clients')}>
            <Text style={{color: quietClients.length ? t.danger : t.good, fontSize: 24, fontWeight: '700'}}>{quietClients.length}</Text>
          </Card>
        </View>
        <View style={{flex: 1}}>
          <Card title="SKILLS">
            <Text style={{color: t.violet, fontSize: 24, fontWeight: '700'}}>{counts.skills}</Text>
          </Card>
        </View>
      </View>

      <View style={{flexDirection: 'row', gap: 8}}>
        <View style={{flex: 1}}>
          <Card title="TASKS" onPress={() => go('Tasks')}>
            <Text style={{color: t.warm, fontSize: 24, fontWeight: '700'}}>{counts.tasks}</Text>
          </Card>
        </View>
        <View style={{flex: 1}}>
          <Card title="REMINDERS" onPress={() => go('Tasks')}>
            <Text style={{color: t.accent, fontSize: 24, fontWeight: '700'}}>{counts.reminders}</Text>
          </Card>
        </View>
        <View style={{flex: 1}}>
          <Card title="CLOUD CALLS">
            <Text style={{color: t.good, fontSize: 24, fontWeight: '700'}}>0</Text>
          </Card>
        </View>
      </View>

      <Text style={s.h3}>Call Prep & 30-Minute Focus Timer</Text>
      <View style={s.card}>
        <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10}}>
          <View>
            <Text style={s.small}>FOCUS SESSION</Text>
            <Text style={{color: t.accent, fontSize: 34, fontWeight: '800', fontFamily: 'monospace'}}>
              {focusSec > 0 ? `${mm}:${ss}` : '30:00'}
            </Text>
          </View>
          {focusSec > 0 && <Chip label="Stop Timer" onPress={() => setFocusSec(0)} />}
        </View>

        {clients.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginBottom: 10}}>
            <View style={{flexDirection: 'row', gap: 8}}>
              {clients.map(c => (
                <Chip key={c.name} label={c.name} on={pickedClient?.name === c.name} onPress={() => setPickedClient(c)} />
              ))}
            </View>
          </ScrollView>
        )}

        <Button label={pickedClient ? `Prep Me for ${pickedClient.name}` : 'Prep Call & Start 30m Timer'} onPress={prepCall} />

        {!!agenda && (
          <View style={{marginTop: 10, backgroundColor: '#040810', borderRadius: 12, padding: 10, borderWidth: 1, borderColor: t.border}}>
            <Text style={{color: '#bae6fd', fontSize: 12, fontFamily: 'monospace'}}>{agenda}</Text>
          </View>
        )}
      </View>
    </ScrollView>
  );
}
