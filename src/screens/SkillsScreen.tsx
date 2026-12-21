import React, {useEffect, useState} from 'react';
import {Pressable, ScrollView, Text, TextInput, View} from 'react-native';
import {Button, Chip, Tag, useUI} from '../components/ui';
import {createSkill, loadSkills, MobileSkill, runSkillInSandbox, SandboxResult} from '../services/skills';

export default function SkillsScreen({refresh}: {refresh?: string}) {
  const {s, t} = useUI();
  const [skills, setSkills] = useState<MobileSkill[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [instruction, setInstruction] = useState('');
  const [testInput, setTestInput] = useState('');
  const [result, setResult] = useState<SandboxResult | null>(null);

  useEffect(() => {
    loadSkills().then(list => {
      setSkills(list);
      if (list[0]) {
        setSelectedId(prev => prev || list[0].id);
        setTestInput(prev => prev || list[0].sampleInput);
      }
    });
  }, [refresh]);

  const selected = skills.find(x => x.id === selectedId) ?? skills[0];

  const select = (sk: MobileSkill) => {
    setSelectedId(sk.id);
    setTestInput(sk.sampleInput);
    setResult(null);
  };

  const addSkill = async (prompt: string) => {
    if (!prompt.trim()) return;
    const updated = await createSkill(prompt.trim());
    setSkills(updated);
    setInstruction('');
    select(updated[0]);
  };

  const runTest = () => {
    if (!selected) return;
    setResult(runSkillInSandbox(selected.code, testInput));
  };

  return (
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{paddingBottom: 110}}>
      <View style={{flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'}}>
        <Text style={s.title}>Self-Writing Skills</Text>
        <Tag label="ISOLATED SANDBOX" color={t.good} bg="rgba(16,185,129,0.16)" />
      </View>

      <Text style={[s.small, {marginBottom: 8}]}>
        Describe any repeated task in one sentence. Spectrum writes JavaScript, tests it in an offline sandbox (no network), and installs it live.
      </Text>

      <TextInput
        value={instruction}
        onChangeText={setInstruction}
        placeholder="e.g. Summarize meeting notes into action items"
        placeholderTextColor={t.dim}
        style={s.input}
      />
      <Button label="Write & Sandbox-Test Skill" onPress={() => addSkill(instruction)} />

      <View style={s.seg}>
        <Chip label="+ Review Reply" onPress={() => addSkill('Reply to Google reviews warmly')} />
        <Chip label="+ Meeting Summarizer" onPress={() => addSkill('Summarize meeting notes into action items')} />
        <Chip label="+ Proposal Email" onPress={() => addSkill('Write a warm client proposal email')} />
      </View>

      <Text style={s.h3}>{`Skills I Wrote (${skills.length})`}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginBottom: 10}}>
        <View style={{flexDirection: 'row', gap: 8}}>
          {skills.map(sk => (
            <Chip key={sk.id} label={sk.name} on={sk.id === selected?.id} onPress={() => select(sk)} />
          ))}
        </View>
      </ScrollView>

      {selected && (
        <View style={s.card}>
          <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6}}>
            <Text style={{color: t.accent, fontWeight: '700', fontSize: 14}}>{`${selected.name}.js`}</Text>
            <Tag
              label={selected.sandboxPassed ? 'SANDBOX PASS' : 'CHECK CODE'}
              color={selected.sandboxPassed ? t.good : t.danger}
              bg={selected.sandboxPassed ? 'rgba(16,185,129,0.16)' : 'rgba(244,63,94,0.18)'}
            />
          </View>
          <Text style={[s.small, {marginBottom: 8}]}>{selected.description}</Text>

          <View style={{backgroundColor: '#040810', borderRadius: 12, padding: 10, borderWidth: 1, borderColor: t.border, marginBottom: 10}}>
            <Text style={{color: '#bae6fd', fontSize: 11, fontFamily: 'monospace'}}>{selected.code}</Text>
          </View>

          <Text style={[s.small, {marginBottom: 4}]}>TEST INPUT</Text>
          <TextInput
            value={testInput}
            onChangeText={setTestInput}
            multiline
            placeholder="Paste sample text to run in sandbox…"
            placeholderTextColor={t.dim}
            style={[s.input, {borderRadius: 14, padding: 10, minHeight: 64, textAlignVertical: 'top'}]}
          />
          <Pressable style={s.button} onPress={runTest}>
            <Text style={{color: t.onPrimary, textAlign: 'center', fontWeight: '700'}}>Run in Sandbox</Text>
          </Pressable>

          <Text style={[s.small, {marginTop: 10, marginBottom: 4}]}>
            {result ? `OUTPUT (${result.durationMs}ms · ${result.ok ? 'PASSED' : 'BLOCKED'})` : 'LAST VERIFIED OUTPUT'}
          </Text>
          <View style={{backgroundColor: t.chipBg, borderRadius: 12, padding: 10, borderWidth: 1, borderColor: t.border}}>
            <Text style={{color: result && !result.ok ? t.danger : t.textSoft, fontSize: 13}}>
              {result ? (result.ok ? result.output : result.error) : selected.lastTestOutput}
            </Text>
          </View>
        </View>
      )}
    </ScrollView>
  );
}
