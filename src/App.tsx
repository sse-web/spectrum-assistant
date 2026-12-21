import React, {useCallback, useEffect, useState} from 'react';
import {AppState, BackHandler, Keyboard, Platform, Pressable, SafeAreaView, StatusBar, StyleSheet, Text, View, useColorScheme} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import RNFS from 'react-native-fs';
import {LABEL, Tab, TabIcon, TABS} from './components/TabIcon';
import {useUI} from './components/ui';
import ChatScreen from './screens/ChatScreen';
import ClientsScreen from './screens/ClientsScreen';
import CommandScreen from './screens/CommandScreen';
import HelpScreen from './screens/HelpScreen';
import HomeScreen from './screens/HomeScreen';
import MoreScreen, {MorePage} from './screens/MoreScreen';
import OnboardingScreen from './screens/OnboardingScreen';
import SettingsScreen from './screens/SettingsScreen';
import SkillsScreen from './screens/SkillsScreen';
import StoreScreen from './screens/StoreScreen';
import TasksScreen from './screens/TasksScreen';
import {allStatus, PERMS} from './services/permissions';
import {DARK, LIGHT, ThemeProvider} from './theme';
import {useAssistant} from './useAssistant';

const FLAG = `${RNFS.DocumentDirectoryPath}/onboarded.txt`;
const PAGE_TITLE: Record<MorePage, string> = {
  Command: 'Command Center',
  Skills: 'Self-Writing Skills',
  Store: 'Language store',
  Settings: 'Settings',
  Help: 'What can I say?',
};

export default function App() {
  const a = useAssistant();
  const scheme = useColorScheme();
  const mode = a.settings.theme === 'system' ? (scheme === 'light' ? 'light' : 'dark') : a.settings.theme;
  return (
    <ThemeProvider palette={mode === 'light' ? LIGHT : DARK}>
      <Shell a={a} />
    </ThemeProvider>
  );
}

function Shell({a}: {a: ReturnType<typeof useAssistant>}) {
  const {t, s} = useUI();
  const [tab, setTab] = useState<Tab>('Home');
  const [ready, setReady] = useState<boolean | null>(null);
  const [setup, setSetup] = useState(false);
  const [page, setPage] = useState<MorePage | null>(null);
  const [missing, setMissing] = useState<string[]>([]);
  const [kb, setKb] = useState(false);
  const refresh = `${tab}:${page ?? ''}:${a.turns.length}`;
  const openPage = (p: MorePage) => {
    setTab('More');
    setPage(p);
  };

  useEffect(() => {
    RNFS.exists(FLAG).then(setReady);
  }, []);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (tab === 'More' && page) {
        setPage(null);
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [tab, page]);
  useEffect(() => {
    const on = Keyboard.addListener('keyboardDidShow', () => setKb(true));
    const off = Keyboard.addListener('keyboardDidHide', () => setKb(false));
    return () => {
      on.remove();
      off.remove();
    };
  }, []);
  const check = useCallback(() => {
    allStatus().then(st => setMissing(PERMS.filter(p => !st[p.id]).map(p => p.title)));
  }, []);
  useEffect(() => {
    check();
    const sub = AppState.addEventListener('change', x => x === 'active' && check());
    return () => sub.remove();
  }, [check, ready, setup]);

  if (ready === null) return null;
  if (!ready || setup) {
    return (
      <OnboardingScreen
        permissionsOnly={ready && setup}
        onDone={async () => {
          await RNFS.writeFile(FLAG, '1', 'utf8');
          setReady(true);
          setSetup(false);
          check();
        }}
      />
    );
  }

  const hide = (on: boolean) => (on ? {display: 'none' as const} : null);
  return (
    <LinearGradient colors={[t.bgTop, t.bg, t.bg]} locations={[0, 0.5, 1]} style={{flex: 1}}>
      <StatusBar barStyle={t.dark ? 'light-content' : 'dark-content'} backgroundColor="transparent" translucent />
      <SafeAreaView style={x.safe}>
        {missing.length > 0 && (
          <Pressable
            style={[x.banner, {backgroundColor: t.dark ? 'rgba(245,158,11,0.14)' : 'rgba(180,83,9,0.08)', borderColor: t.warm}]}
            onPress={() => setSetup(true)}
          >
            <Text style={{color: t.warm, fontSize: 12}}>{`Locked until allowed: ${missing.join(', ')}. Tap to set up.`}</Text>
          </Pressable>
        )}
        {a.download && (
          <View style={[s.card, {paddingVertical: 8, marginBottom: 8}]}>
            <View style={{flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6}}>
              <Text style={{color: t.textSoft, fontSize: 12, fontWeight: '600'}}>{a.download.label}</Text>
              <Text style={{color: t.accent, fontSize: 12, fontWeight: '700'}}>{`${a.download.progress}%`}</Text>
            </View>
            <View style={{height: 5, borderRadius: 3, backgroundColor: t.track, overflow: 'hidden'}}>
              <View style={{height: '100%', borderRadius: 3, backgroundColor: t.accent, width: `${Math.max(4, Math.min(100, a.download.progress))}%`}} />
            </View>
          </View>
        )}

        <View style={{flex: 1}}>
          <View style={[x.fill, hide(tab !== 'Home')]}>
            <HomeScreen a={a} go={v => setTab(v as Tab)} openAgentPage={p => openPage(p)} />
          </View>
          <View style={[x.fill, hide(tab !== 'Chat')]}>
            <ChatScreen a={a} />
          </View>
          <View style={[x.fill, hide(tab !== 'Tasks')]}>
            <TasksScreen refresh={refresh} />
          </View>
          <View style={[x.fill, hide(tab !== 'Clients')]}>
            <ClientsScreen a={a} go={v => setTab(v as Tab)} refresh={refresh} />
          </View>
          <View style={[x.fill, hide(tab !== 'More')]}>
            {page && (
              <Pressable style={{paddingVertical: 8}} onPress={() => setPage(null)}>
                <Text style={{color: t.accent, fontSize: 14, fontWeight: '600'}}>{`‹  Agent OS  ·  ${PAGE_TITLE[page]}`}</Text>
              </Pressable>
            )}
            <View style={[x.fill, hide(page !== null)]}>
              <MoreScreen open={setPage} onSetup={() => setSetup(true)} locked={missing.length} />
            </View>
            <View style={[x.fill, hide(page !== 'Command')]}>
              <CommandScreen refresh={refresh} go={v => {setPage(null); setTab(v as Tab);}} />
            </View>
            <View style={[x.fill, hide(page !== 'Skills')]}>
              <SkillsScreen refresh={refresh} />
            </View>
            <View style={[x.fill, hide(page !== 'Store')]}>
              <StoreScreen a={a} refresh={refresh} />
            </View>
            <View style={[x.fill, hide(page !== 'Settings')]}>
              <SettingsScreen a={a} refresh={refresh} onStore={() => openPage('Store')} onSetup={() => setSetup(true)} />
            </View>
            <View style={[x.fill, hide(page !== 'Help')]}>
              <HelpScreen />
            </View>
          </View>
        </View>

        {!kb && (
          <View style={[x.nav, {backgroundColor: t.navBg, borderColor: t.border}]}>
            {TABS.map(name => {
              const active = tab === name;
              return (
                <Pressable
                  key={name}
                  style={x.navBtn}
                  onPress={() => {
                    if (name === 'More') setPage(null);
                    setTab(name);
                  }}
                  accessibilityLabel={LABEL[name]}
                >
                  <TabIcon tab={name} color={active ? t.accent : t.dim} />
                  <Text style={{color: active ? t.accent : t.dim, fontSize: 11, fontWeight: active ? '700' : '500'}}>{LABEL[name]}</Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </SafeAreaView>
    </LinearGradient>
  );
}

const x = StyleSheet.create({
  safe: {flex: 1, paddingHorizontal: 18, paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) + 6 : 8},
  fill: {flex: 1},
  banner: {borderWidth: 1, borderRadius: 12, padding: 8, marginBottom: 8},
  nav: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 14,
    height: 68,
    borderRadius: 34,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    elevation: 8,
  },
  navBtn: {alignItems: 'center', justifyContent: 'center', width: 64, height: 60},
});
