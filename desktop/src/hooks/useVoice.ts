import {useCallback, useEffect, useRef, useState} from 'react';

export type Phase = 'idle' | 'listening' | 'transcribing' | 'thinking' | 'speaking';
const api = () => window.spectrum;

// Microphone in, speech recognition, the assistant, and spoken replies out.
export function useVoice(opts: {ready: boolean; onError: (m: string) => void}) {
  const [phase, setPhaseState] = useState<Phase>('idle');
  const [level, setLevel] = useState(0);
  const [partial, setPartial] = useState('');
  const [reply, setReply] = useState('');
  const [asked, setAsked] = useState('');
  const phaseRef = useRef<Phase>('idle');
  const mic = useRef<{ctx: AudioContext; stream: MediaStream; node: ScriptProcessorNode; chunks: Float32Array[]; heard: boolean; quiet: number; busy: boolean; timer: number} | null>(null);
  const play = useRef<{ctx: AudioContext | null; next: number; sources: AudioBufferSourceNode[]; id: string; ended: boolean}>({ctx: null, next: 0, sources: [], id: '', ended: true});
  const activeId = useRef('');

  const setPhase = (p: Phase) => {phaseRef.current = p; setPhaseState(p);};

  const stopPlayback = useCallback(() => {
    play.current.sources.forEach(s => {try {s.stop();} catch { /* already stopped */ }});
    play.current.sources = [];
    play.current.next = 0;
  }, []);

  const goIdle = useCallback(() => {
    setPhase('idle');
    setLevel(0);
  }, []);

  // ---- playback of Kokoro audio as it arrives
  useEffect(() => {
    const offChunk = api().on('tts:chunk', ({id, samples, rate}: {id: string; samples: Float32Array; rate: number}) => {
      if (id !== activeId.current) return;
      const p = play.current;
      p.ctx ??= new AudioContext();
      const buf = p.ctx.createBuffer(1, samples.length, rate);
      buf.copyToChannel(samples, 0);
      const src = p.ctx.createBufferSource();
      src.buffer = buf;
      src.connect(p.ctx.destination);
      const at = Math.max(p.ctx.currentTime + 0.03, p.next);
      src.start(at);
      p.next = at + buf.duration;
      p.sources.push(src);
      src.onended = () => {p.sources = p.sources.filter(x => x !== src);};
      setPhase('speaking');
    });
    const offText = api().on('ask:text', ({id, text}: {id: string; text: string}) => {
      if (id === activeId.current) setReply(text);
    });
    const offDone = api().on('ask:done', ({id}: {id: string}) => {
      if (id !== activeId.current) return;
      setReply('');
      setAsked('');
      if (phaseRef.current === 'thinking') goIdle();
    });
    const offEnd = api().on('tts:end', ({id}: {id: string}) => {
      if (id !== activeId.current) return;
      const p = play.current;
      const wait = p.ctx ? Math.max(0, (p.next - p.ctx.currentTime) * 1000) : 0;
      window.setTimeout(() => {if (id === activeId.current) goIdle();}, wait + 120);
    });
    const offErr = api().on('ask:error', ({id, message}: {id: string; message: string}) => {
      if (id === activeId.current) {
        opts.onError(message);
        setReply('');
        setAsked('');
        goIdle();
      }
    });
    return () => {offChunk(); offText(); offDone(); offEnd(); offErr();};
  }, [goIdle, opts]);

  const submit = useCallback(async (text: string, speak: boolean) => {
    const t = text.trim();
    if (!t) return goIdle();
    stopPlayback();
    setAsked(t);
    setReply('');
    setPhase('thinking');
    activeId.current = await api().ask(t, speak);
  }, [goIdle, stopPlayback]);

  const stop = useCallback(() => {
    api().stop();
    stopPlayback();
    activeId.current = '';
    setReply('');
    setAsked('');
    goIdle();
  }, [goIdle, stopPlayback]);

  // ---- microphone
  const finish = useCallback(async () => {
    const m = mic.current;
    if (!m) return;
    mic.current = null;
    window.clearInterval(m.timer);
    m.node.disconnect();
    m.stream.getTracks().forEach(t => t.stop());
    m.ctx.close();
    setLevel(0);
    setPhase('transcribing');
    const total = m.chunks.reduce((n, c) => n + c.length, 0);
    const all = new Float32Array(total);
    let o = 0;
    m.chunks.forEach(c => {all.set(c, o); o += c.length;});
    try {
      const text = m.heard ? await api().transcribe(all) : '';
      setPartial('');
      if (text) await submit(text, true);
      else goIdle();
    } catch (e: any) {
      setPartial('');
      opts.onError(e?.message ?? String(e));
      goIdle();
    }
  }, [goIdle, opts, submit]);

  const start = useCallback(async () => {
    if (!opts.ready) return opts.onError('Download the models first: open Settings and choose Models.');
    api().stop();
    stopPlayback();
    activeId.current = '';
    setReply('');
    setAsked('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: true, noiseSuppression: true, channelCount: 1}});
      const ctx = new AudioContext({sampleRate: 16000});
      const source = ctx.createMediaStreamSource(stream);
      const node = ctx.createScriptProcessor(4096, 1, 1);
      const state = {ctx, stream, node, chunks: [] as Float32Array[], heard: false, quiet: 0, busy: false, timer: 0};
      node.onaudioprocess = e => {
        const data = new Float32Array(e.inputBuffer.getChannelData(0));
        state.chunks.push(data);
        const rms = Math.sqrt(data.reduce((a, v) => a + v * v, 0) / data.length);
        setLevel(Math.min(1, rms * 9));
        if (rms > 0.015) {state.heard = true; state.quiet = 0;}
        else if (state.heard) state.quiet += data.length / 16000;
        // About 1.6 seconds of quiet after you spoke ends the sentence.
        if (state.heard && state.quiet > 1.6) finish();
      };
      source.connect(node);
      node.connect(ctx.destination);
      // Live words while you talk: transcribe what has been said so far every few seconds.
      state.timer = window.setInterval(async () => {
        if (state.busy || !state.heard || !mic.current) return;
        state.busy = true;
        const total = state.chunks.reduce((n, c) => n + c.length, 0);
        const all = new Float32Array(total);
        let o = 0;
        state.chunks.forEach(c => {all.set(c, o); o += c.length;});
        try {
          const text = await api().transcribe(all);
          if (mic.current === state) setPartial(text);
        } catch { /* the final pass reports errors */ }
        state.busy = false;
      }, 2500);
      mic.current = state;
      setPartial('');
      setPhase('listening');
    } catch {
      opts.onError('Spectrum could not open the microphone. Check Windows Settings → Privacy → Microphone.');
      goIdle();
    }
  }, [finish, goIdle, opts, stopPlayback]);

  // One button for everything: talk, finish talking, or stop Spectrum mid-sentence.
  const toggle = useCallback(() => {
    if (phaseRef.current === 'idle') start();
    else if (phaseRef.current === 'listening') finish();
    else if (phaseRef.current === 'speaking') start(); // interrupt and talk
    else stop();
  }, [finish, start, stop]);

  useEffect(() => api().on('hotkey:talk', toggle), [toggle]);
  return {phase, level, partial, reply, asked, toggle, stop, submit};
}
