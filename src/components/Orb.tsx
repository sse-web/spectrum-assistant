import React, {useEffect, useRef} from 'react';
import {Animated, Easing, Pressable, StyleSheet, Text, View} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import {useTheme} from '../theme';
import type {Phase} from '../useAssistant';

const CORE: Record<Phase, [string, string, string]> = {
  idle: ['#a5f3fc', '#38bdf8', '#6366f1'],
  listening: ['#a7f3d0', '#34d399', '#0ea5e9'],
  thinking: ['#e9d5ff', '#a78bfa', '#6366f1'],
  speaking: ['#fbcfe8', '#f472b6', '#8b5cf6'],
};
const LABELS: Record<Phase, string> = {idle: 'TALK', listening: 'LISTENING', thinking: 'STOP', speaking: 'STOP'};

export default function Orb({phase, rms = 0, onPress}: {phase: Phase; rms?: number; onPress: () => void}) {
  const t = useTheme();
  const spin = useRef(new Animated.Value(0)).current;
  const voiceScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    spin.setValue(0);
    const loop = Animated.loop(
      Animated.timing(spin, {toValue: 1, duration: phase === 'idle' ? 10000 : 2200, easing: Easing.linear, useNativeDriver: true}),
    );
    loop.start();
    return () => loop.stop();
  }, [phase, spin]);

  useEffect(() => {
    Animated.timing(voiceScale, {toValue: phase === 'listening' ? 1 + rms * 0.28 : 1, duration: 80, useNativeDriver: true}).start();
  }, [rms, phase, voiceScale]);

  const rotate = spin.interpolate({inputRange: [0, 1], outputRange: ['0deg', '360deg']});
  const breathe = spin.interpolate({inputRange: [0, 0.5, 1], outputRange: [1, 1.06, 1]});
  const glow = t.dark ? 0.2 : 0.14;

  return (
    <Pressable
      style={({pressed}) => [s.area, pressed && {transform: [{scale: 0.95}]}]}
      onPress={onPress}
      accessibilityLabel="Talk to Spectrum">
      {[250, 210, 172].map((size, i) => (
        <View key={size} style={{position: 'absolute', width: size, height: size, borderRadius: size / 2, backgroundColor: CORE[phase][1], opacity: glow * (0.35 + i * 0.35)}} />
      ))}
      {[214, 176].map((size, i) => (
        <Animated.View
          key={size}
          style={{
            position: 'absolute', width: size, height: size, borderRadius: size * 0.46, borderWidth: 1.4,
            borderColor: i ? t.violet : t.accent, opacity: 0.7,
            transform: [{rotate}, {scale: phase === 'listening' ? voiceScale : breathe}],
          }}
        />
      ))}
      <Animated.View style={{transform: [{scale: voiceScale}]}}>
        <LinearGradient colors={CORE[phase]} start={{x: 0.2, y: 0.1}} end={{x: 0.8, y: 1}} style={s.core}>
          <Text style={s.label}>{LABELS[phase]}</Text>
        </LinearGradient>
      </Animated.View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  area: {height: 256, alignItems: 'center', justifyContent: 'center'},
  core: {width: 138, height: 138, borderRadius: 69, alignItems: 'center', justifyContent: 'center', elevation: 10},
  label: {color: '#ffffff', fontWeight: '700', letterSpacing: 2.5, fontSize: 13},
});
