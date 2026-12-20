import React from 'react';
import {StyleSheet, View} from 'react-native';

export const TABS = ['Home', 'Chat', 'Tasks', 'Clients', 'More'] as const;
export type Tab = (typeof TABS)[number];
export const LABEL: Record<Tab, string> = {Home: 'Home', Chat: 'Chat', Tasks: 'Plan', Clients: 'Clients', More: 'More'};

export function TabIcon({tab, color}: {tab: Tab; color: string}) {
  if (tab === 'Home') {
    return (
      <View style={ic.box}>
        <View style={{width: 16, height: 16, borderRadius: 8, borderWidth: 1.8, borderColor: color, alignItems: 'center', justifyContent: 'center'}}>
          <View style={{width: 6, height: 6, borderRadius: 3, backgroundColor: color}} />
        </View>
      </View>
    );
  }
  if (tab === 'Chat') {
    return (
      <View style={ic.box}>
        <View style={{width: 17, height: 13, borderRadius: 4, borderWidth: 1.8, borderColor: color, justifyContent: 'center', alignItems: 'center', gap: 2}}>
          <View style={{width: 8, height: 1.6, backgroundColor: color, borderRadius: 1}} />
          <View style={{width: 5, height: 1.6, backgroundColor: color, borderRadius: 1}} />
        </View>
      </View>
    );
  }
  if (tab === 'Tasks') {
    return (
      <View style={ic.box}>
        <View style={{width: 16, height: 16, borderRadius: 4, borderWidth: 1.8, borderColor: color, justifyContent: 'center', paddingHorizontal: 3, gap: 2.5}}>
          <View style={{width: 7, height: 1.6, backgroundColor: color, borderRadius: 1}} />
          <View style={{width: 5, height: 1.6, backgroundColor: color, borderRadius: 1}} />
        </View>
      </View>
    );
  }
  if (tab === 'Clients') {
    return (
      <View style={ic.box}>
        <View style={{flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 15}}>
          <View style={{width: 4, height: 8, borderRadius: 1, backgroundColor: color}} />
          <View style={{width: 4, height: 14, borderRadius: 1, backgroundColor: color}} />
          <View style={{width: 4, height: 10, borderRadius: 1, backgroundColor: color}} />
        </View>
      </View>
    );
  }
  if (tab === 'More') {
    return (
      <View style={ic.box}>
        <View style={{flexDirection: 'row', gap: 3}}>
          {[0, 1, 2].map(k => <View key={k} style={{width: 4.5, height: 4.5, borderRadius: 2.25, backgroundColor: color}} />)}
        </View>
      </View>
    );
  }
  return (
    <View style={ic.box}>
      <View style={{gap: 3, width: 16}}>
        <View style={{flexDirection: 'row', alignItems: 'center'}}>
          <View style={{flex: 1, height: 1.8, backgroundColor: color}} />
          <View style={{width: 5, height: 5, borderRadius: 2.5, backgroundColor: color, marginHorizontal: 1}} />
          <View style={{width: 3, height: 1.8, backgroundColor: color}} />
        </View>
        <View style={{flexDirection: 'row', alignItems: 'center'}}>
          <View style={{width: 3, height: 1.8, backgroundColor: color}} />
          <View style={{width: 5, height: 5, borderRadius: 2.5, backgroundColor: color, marginHorizontal: 1}} />
          <View style={{flex: 1, height: 1.8, backgroundColor: color}} />
        </View>
      </View>
    </View>
  );
}

const ic = StyleSheet.create({
  box: {height: 20, width: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 3},
});
