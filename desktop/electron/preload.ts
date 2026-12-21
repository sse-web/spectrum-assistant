import {contextBridge, ipcRenderer} from 'electron';

const on = (channel: string, cb: (payload: any) => void) => {
  const fn = (_: unknown, payload: any) => cb(payload);
  ipcRenderer.on(channel, fn);
  return () => ipcRenderer.removeListener(channel, fn);
};

contextBridge.exposeInMainWorld('spectrum', {
  isDesktop: true,
  data: {
    all: () => ipcRenderer.invoke('data:all'),
    set: (key: string, value: unknown) => ipcRenderer.invoke('data:set', key, value),
  },
  ask: (text: string, speak: boolean, heardByWhisper = false) => ipcRenderer.invoke('ask', text, speak, heardByWhisper),
  stop: () => ipcRenderer.invoke('ask:stop'),
  transcribe: (samples: Float32Array) => ipcRenderer.invoke('stt:transcribe', samples),
  models: {
    status: () => ipcRenderer.invoke('models:status'),
    download: (kind: string, id: string) => ipcRenderer.invoke('models:download', kind, id),
  },
  sys: {
    metrics: () => ipcRenderer.invoke('sys:metrics'),
  },
  city: {
    scan: () => ipcRenderer.invoke('city:scan'),
  },
  call: {
    book: (hour: number, callerName: string, callerCompany: string) =>
      ipcRenderer.invoke('call:book', hour, callerName, callerCompany),
  },
  skills: {
    create: (instruction: string) => ipcRenderer.invoke('skills:create', instruction),
    run: (code: string, input: string) => ipcRenderer.invoke('skills:run', code, input),
  },
  control: {
    prep: (clientId: string) => ipcRenderer.invoke('control:prep', clientId),
    action: (action: 'notepad' | 'calculator' | 'minimize-others' | 'open-folder') =>
      ipcRenderer.invoke('control:action', action),
  },
  memory: {
    search: (query: string) => ipcRenderer.invoke('memory:search', query),
  },
  resetDemo: () => ipcRenderer.invoke('reset:demo'),
  on,
});
