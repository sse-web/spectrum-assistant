import React, {useCallback, useEffect, useState} from 'react';
import {ScrollView, Text, TextInput} from 'react-native';
import {Card, s} from '../components/ui';
import {loadTasks, saveTasks} from '../services/commands';
import {fmt, Item, load, removeReminder} from '../services/reminders';
import {CalendarEvent, getUpcomingEvents} from '../services/schedule';

export default function TasksScreen({refresh: refreshKey}: {refresh?: string}) {
  const [tasks, setTasks] = useState<string[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [typed, setTyped] = useState('');
  const refresh = useCallback(() => {
    loadTasks().then(setTasks);
    load().then(x => setItems(x.sort((p, q) => p.at - q.at)));
    getUpcomingEvents().then(setEvents);
  }, []);
  useEffect(() => {
    refresh();
  }, [refresh, refreshKey]);

  return (
    <ScrollView keyboardShouldPersistTaps="handled">
      <Text style={s.title}>Tasks</Text>
      <TextInput
        style={s.input}
        value={typed}
        onChangeText={setTyped}
        placeholder="Add a task…"
        placeholderTextColor="#64748b"
        onSubmitEditing={async () => {
          if (typed.trim()) {
            await saveTasks([...tasks, typed.trim()]);
            setTyped('');
            refresh();
          }
        }}
      />
      {tasks.map((t, n) => (
        <Card
          key={t + n}
          title="Tap when done"
          onPress={async () => {
            await saveTasks(tasks.filter((_, k) => k !== n));
            refresh();
          }}>
          <Text style={s.text}>{t}</Text>
        </Card>
      ))}
      {!tasks.length && <Text style={s.small}>Say “Add task finish homework”.</Text>}
      <Text style={s.title}>Reminders</Text>
      {items.map(i => (
        <Card
          key={i.id}
          title={`${fmt(i.at)}${i.daily ? ' · every day' : ''} · tap to delete`}
          onPress={async () => {
            await removeReminder(i.id);
            refresh();
          }}>
          <Text style={s.text}>{i.title}</Text>
        </Card>
      ))}
      {!items.length && <Text style={s.small}>Say “Remind me to study at 6 pm”.</Text>}
      <Text style={s.title}>Calendar · next 7 days</Text>
      {events.map(e => (
        <Card key={e.id + e.startMs} title={e.allDay ? 'All day' : fmt(e.startMs)}>
          <Text style={s.text}>{e.title}</Text>
        </Card>
      ))}
      {!events.length && <Text style={s.small}>Nothing in your calendar. Allow Calendar access in Permissions to see it here.</Text>}
    </ScrollView>
  );
}
