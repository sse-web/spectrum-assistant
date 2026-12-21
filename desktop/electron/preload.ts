import {contextBridge, ipcRenderer} from 'electron';

const on = (channel: string, cb: (payload: any) => void) => {
  const fn = (_: unknown, payload: any) => cb(payload);
  ipcRenderer.on(channel, fn);
  return () => ipcRenderer.removeListener(channel, fn);
};

contextBridge.exposeInMainWorld('spectrum', {
  data: {all: () => ipcRenderer.invoke('data:all'), set: (key: string, value: unknown) => ipcRenderer.invoke('data:set', key, value)},
  ask: (text: string, speak: boolean) => ipcRenderer.invoke('ask', text, speak),
  stop: () => ipcRenderer.invoke('ask:stop'),
  transcribe: (samples: Float32Array) => ipcRenderer.invoke('stt:transcribe', samples),
  models: {status: () => ipcRenderer.invoke('models:status'), download: (kind: string, id: string) => ipcRenderer.invoke('models:download', kind, id)},
  calls: {dial: (number: string, name: string) => ipcRenderer.invoke('calls:dial', number, name)},
  import: {contacts: () => ipcRenderer.invoke('import:contacts'), calendar: () => ipcRenderer.invoke('import:calendar')},
  briefing: () => ipcRenderer.invoke('briefing'),
  wipe: () => ipcRenderer.invoke('wipe'),
  setTheme: (dark: boolean) => ipcRenderer.invoke('theme', dark),
  on,
});
