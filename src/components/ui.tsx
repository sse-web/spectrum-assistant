import React, {useMemo} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {Palette, useTheme} from '../theme';

export const makeStyles = (t: Palette) =>
  StyleSheet.create({
    card: {backgroundColor: t.surface, borderColor: t.border, borderWidth: 1, borderRadius: 20, padding: 14, marginBottom: 10, elevation: t.dark ? 0 : 1},
    chip: {borderWidth: 1, borderColor: t.border, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9, backgroundColor: t.chipBg},
    on: {borderColor: t.accent, backgroundColor: t.accentSoft},
    chipText: {color: t.textSoft, fontSize: 13},
    seg: {flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 6},
    small: {color: t.dim, fontSize: 12},
    text: {color: t.text, fontSize: 16},
    title: {color: t.text, fontSize: 26, fontWeight: '600', marginVertical: 10},
    h3: {color: t.text, fontSize: 18, fontWeight: '600', marginTop: 18, marginBottom: 10},
    button: {backgroundColor: t.primary, borderRadius: 16, padding: 13, marginVertical: 4},
    input: {color: t.text, backgroundColor: t.surface, borderColor: t.border, borderWidth: 1, borderRadius: 24, paddingHorizontal: 18, marginVertical: 6},
    tag: {fontSize: 11, fontWeight: '600', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3, overflow: 'hidden'},
  });

export function useUI() {
  const t = useTheme();
  const s = useMemo(() => makeStyles(t), [t]);
  return {t, s};
}

export const Card = ({title, children, onPress}: {title?: string; children: React.ReactNode; onPress?: () => void}) => {
  const {s} = useUI();
  return (
    <Pressable style={s.card} onPress={onPress} disabled={!onPress}>
      {!!title && <Text style={s.small}>{title}</Text>}
      {children}
    </Pressable>
  );
};

export const Chip = ({label, on, onPress}: {label: string; on?: boolean; onPress?: () => void}) => {
  const {s} = useUI();
  return (
    <Pressable style={[s.chip, on && s.on]} onPress={onPress} disabled={!onPress}>
      <Text style={s.chipText}>{label}</Text>
    </Pressable>
  );
};

export function Segment<T extends string | number | boolean>({value, options, onChange}:
  {value: T; options: [string, T][]; onChange: (v: T) => void}) {
  const {s} = useUI();
  return (
    <View style={s.seg}>
      {options.map(([label, v]) => (
        <Pressable key={label} style={[s.chip, value === v && s.on]} onPress={() => onChange(v)}>
          <Text style={s.chipText}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export const Button = ({label, onPress, danger}: {label: string; onPress: () => void; danger?: boolean}) => {
  const {s, t} = useUI();
  return (
    <Pressable onPress={onPress} style={[s.button, danger && {backgroundColor: t.dangerBg}]}>
      <Text style={{color: t.onPrimary, textAlign: 'center', fontWeight: '600'}}>{label}</Text>
    </Pressable>
  );
};

export const Tag = ({label, color, bg}: {label: string; color: string; bg: string}) => {
  const {s} = useUI();
  return <Text style={[s.tag, {color, backgroundColor: bg, alignSelf: 'flex-start'}]}>{label}</Text>;
};
