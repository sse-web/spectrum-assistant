import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {Pressable, ScrollView, Text, TextInput, View} from 'react-native';
import {Tag, useUI} from '../components/ui';
import {loadTasks, saveTasks} from '../services/commands';
import {Item, load, removeReminder} from '../services/reminders';
import {CalendarEvent, getUpcomingEvents} from '../services/schedule';

type Row = {key: string; at: number; end?: number; title: string; kind: 'calendar' | 'reminder'; id?: number; daily?: boolean; allDay?: boolean};
const time = (ms: number) => new Date(ms).toLocaleTimeString('en-IN', {hour: 'numeric', minute: '2-digit'});
const day = (ms: number) => {
  const d = new Date(ms), n = new Date();
  const diff = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(n).setHours(0, 0, 0, 0)) / 86400000);
  return diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : d.toLocaleDateString('en-IN', {weekday: 'long', day: 'numeric', month: 'short'});
};

export default function TasksScreen({refresh: refreshKey}: {refresh?: string}) {
  const {s, t} = useUI();
  const [tasks, setTasks] = useState<string[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [typed, setTyped] = useState('');
  const refresh = useCallback(() => {
    loadTasks().then(setTasks);
    load().then(setItems);
    getUpcomingEvents().then(setEvents);
  }, []);
  useEffect(() => { refresh(); }, [refresh, refreshKey]);

  const rows = useMemo<Row[]>(() => [
    ...events.map(e => ({key: `c${e.id}${e.startMs}`, at: e.startMs, end: e.endMs, title: e.title, kind: 'calendar' as const, allDay: e.allDay})),
    ...items.map(i => ({key: `r${i.id}`, at: i.at, title: i.title, kind: 'reminder' as const, id: i.id, daily: i.daily})),
  ].sort((p, q) => p.at - q.at), [events, items]);

  // Free gap between today's calendar events (9 AM to 9 PM), at least an hour long.
  const gap = useMemo(() => {
    const d = new Date();
    let from = Math.max(Date.now(), new Date(d).setHours(9, 0, 0, 0));
    const until = new Date(d).setHours(21, 0, 0, 0);
    const today = events.filter(e => !e.allDay && day(e.startMs) === 'Today').sort((p, q) => p.startMs - q.startMs);
    for (const e of today) {
      if (e.startMs - from >= 3600000) return {from, to: e.startMs};
      from = Math.max(from, e.endMs);
    }
    return until - from >= 3600000 && today.length ? {from, to: until} : null;
  }, [events]);

  const groups: [string, Row[]][] = [];
  rows.forEach(r => {
    const g = day(r.at);
    const last = groups[groups.length - 1];
    last && last[0] === g ? last[1].push(r) : groups.push([g, [r]]);
  });

  return (
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{paddingBottom: 110}}>
      <Text style={s.title}>Plan</Text>
      {gap && (
        <View style={{borderWidth: 1.5, borderStyle: 'dashed', borderColor: t.accent, borderRadius: 18, padding: 12, marginBottom: 10}}>
          <Text style={{color: t.accent, fontSize: 14}}>{`Free today · ${time(gap.from)} to ${time(gap.to)}`}</Text>
          <Text style={s.small}>Say “book Emma at 4” to use it.</Text>
        </View>
      )}
      {groups.map(([g, list]) => (
        <View key={g}>
          <Text style={[s.small, {marginVertical: 6, letterSpacing: 0.6}]}>{g.toUpperCase()}</Text>
          {list.map(r => (
            <View key={r.key} style={[s.card, {flexDirection: 'row', alignItems: 'center', gap: 12}]}>
              <Text style={[s.small, {width: 62}]}>{r.allDay ? 'All day' : time(r.at)}</Text>
              <View style={{flex: 1, gap: 6}}>
                <Text style={{color: t.text, fontSize: 15, fontWeight: '500'}}>{r.title}</Text>
                <Tag label={r.kind === 'calendar' ? 'Calendar' : r.daily ? 'Reminder · every day' : 'Reminder'}
                  color={r.kind === 'calendar' ? t.accent : t.violet} bg={r.kind === 'calendar' ? t.accentSoft : t.dark ? 'rgba(167,139,250,0.18)' : 'rgba(109,40,217,0.1)'} />
              </View>
              {r.kind === 'reminder' && (
                <Pressable accessibilityLabel="Delete reminder" hitSlop={10} onPress={async () => { await removeReminder(r.id!); refresh(); }}>
                  <Text style={{color: t.dim, fontSize: 18}}>✕</Text>
                </Pressable>
              )}
            </View>
          ))}
        </View>
      ))}
      {!rows.length && <Text style={s.small}>Nothing coming up. Say “Remind me to study at 6 pm”, or allow Calendar access to see your events.</Text>}

      <Text style={s.h3}>Tasks</Text>
      <TextInput style={s.input} value={typed} onChangeText={setTyped} placeholder="Add a task…" placeholderTextColor={t.dim}
        onSubmitEditing={async () => { if (typed.trim()) { await saveTasks([...tasks, typed.trim()]); setTyped(''); refresh(); } }} />
      {tasks.map((task, n) => (
        <Pressable key={task + n} style={[s.card, {flexDirection: 'row', alignItems: 'center', gap: 12, padding: 13}]}
          onPress={async () => { await saveTasks(tasks.filter((_, k) => k !== n)); refresh(); }}>
          <View style={{width: 22, height: 22, borderRadius: 8, borderWidth: 1.8, borderColor: t.dim}} />
          <Text style={{color: t.text, fontSize: 15, flex: 1}}>{task}</Text>
        </Pressable>
      ))}
      {!tasks.length && <Text style={s.small}>No tasks. Say “Add task finish homework”. Tap a task when it’s done.</Text>}
    </ScrollView>
  );
}
