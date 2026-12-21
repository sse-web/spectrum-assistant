import {useCallback, useEffect, useRef, useState} from 'react';

export type Phase = 'idle' | 'listening' | 'transcribing' | 'thinking' | 'speaking';

export function useVoice(opts: {ready: boolean; onError: (m: string) => void}) {
  const [phase, setPhaseState] = useState<Phase>('idle');
  const [level, setLevel] = useState(0);
  const [partial, setPartial] = useState('');
  const [reply, setReply] = useState('');
  const phaseRef = useRef<Phase>('idle');
  const mic = useRef<{
    ctx: AudioContext;
    stream: MediaStream;
    node: ScriptProcessorNode;
    chunks: Float32Array[];
    heard: boolean;
    quiet: number;
  } | null>(null);
  const play = useRef<{ctx: AudioContext | null; next: number; sources: AudioBufferSourceNode[]}>({
    ctx: null,
    next: 0,
    sources: [],
  });
  const activeId = useRef('');

  const setPhase = (p: Phase) => {
    phaseRef.current = p;
    setPhaseState(p);
  };

  const stopPlayback = useCallback(() => {
    play.current.sources.forEach(s => {
      try {
        s.stop();
      } catch {
        // ignore
      }
    });
    play.current.sources = [];
    play.current.next = 0;
  }, []);

  const goIdle = useCallback(() => {
    setPhase('idle');
    setLevel(0);
  }, []);

  useEffect(() => {
    const offChunk = window.spectrum.on('tts:chunk', ({id, samples, rate}: {id: string; samples: Float32Array; rate: number}) => {
      if (id !== activeId.current) return;
      const p = play.current;
      p.ctx ??= new AudioContext();
      const buf = p.ctx.createBuffer(1, samples.length, rate);
      buf.copyToChannel(new Float32Array(samples), 0);
      const src = p.ctx.createBufferSource();
      src.buffer = buf;
      src.connect(p.ctx.destination);
      const at = Math.max(p.ctx.currentTime + 0.03, p.next);
      src.start(at);
      p.next = at + buf.duration;
      p.sources.push(src);
      src.onended = () => {
        p.sources = p.sources.filter(x => x !== src);
      };
      setPhase('speaking');
    });

    const offText = window.spectrum.on('ask:text', ({id, text}: {id: string; text: string}) => {
      if (id === activeId.current) setReply(text);
    });

    const offDone = window.spectrum.on('ask:done', ({id}: {id: string}) => {
      if (id !== activeId.current) return;
      setReply('');
      if (phaseRef.current === 'thinking') goIdle();
    });

    const offEnd = window.spectrum.on('tts:end', ({id}: {id: string}) => {
      if (id !== activeId.current) return;
      const p = play.current;
      const wait = p.ctx ? Math.max(0, (p.next - p.ctx.currentTime) * 1000) : 0;
      window.setTimeout(() => {
        if (id === activeId.current) goIdle();
      }, wait + 120);
    });

    const offErr = window.spectrum.on('ask:error', ({id, message}: {id: string; message: string}) => {
      if (id === activeId.current) {
        opts.onError(message);
        setReply('');
        goIdle();
      }
    });

    return () => {
      offChunk();
      offText();
      offDone();
      offEnd();
      offErr();
    };
  }, [goIdle, opts]);

  const submit = useCallback(
    async (text: string, speak: boolean, heardByWhisper = false) => {
      const t = text.trim();
      if (!t) return goIdle();
      stopPlayback();
      setReply('');
      setPhase('thinking');
      activeId.current = await window.spectrum.ask(t, speak, heardByWhisper);
    },
    [goIdle, stopPlayback],
  );

  const stop = useCallback(() => {
    window.spectrum.stop();
    stopPlayback();
    activeId.current = '';
    setReply('');
    goIdle();
  }, [goIdle, stopPlayback]);

  const finish = useCallback(async () => {
    const m = mic.current;
    if (!m) return;
    mic.current = null;
    m.node.disconnect();
    m.stream.getTracks().forEach(t => t.stop());
    m.ctx.close();
    setLevel(0);
    setPhase('transcribing');
    const total = m.chunks.reduce((n, c) => n + c.length, 0);
    const all = new Float32Array(total);
    let o = 0;
    m.chunks.forEach(c => {
      all.set(c, o);
      o += c.length;
    });
    try {
      const text = m.heard ? await window.spectrum.transcribe(all) : '';
      setPartial('');
      if (text) await submit(text, true, true);
      else goIdle();
    } catch (e: any) {
      setPartial('');
      opts.onError(e?.message ?? String(e));
      goIdle();
    }
  }, [goIdle, opts, submit]);

  const start = useCallback(async () => {
    if (!opts.ready) return opts.onError('Download Whisper Ears in Models first, or use the text box / Test Call buttons.');
    window.spectrum.stop();
    stopPlayback();
    activeId.current = '';
    setReply('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {echoCancellation: true, noiseSuppression: true, channelCount: 1},
      });
      const ctx = new AudioContext({sampleRate: 16000});
      const source = ctx.createMediaStreamSource(stream);
      const node = ctx.createScriptProcessor(4096, 1, 1);
      const state = {ctx, stream, node, chunks: [] as Float32Array[], heard: false, quiet: 0};
      node.onaudioprocess = e => {
        const data = new Float32Array(e.inputBuffer.getChannelData(0));
        state.chunks.push(data);
        const rms = Math.sqrt(data.reduce((a, v) => a + v * v, 0) / data.length);
        setLevel(Math.min(1, rms * 9));
        if (rms > 0.015) {
          state.heard = true;
          state.quiet = 0;
        } else if (state.heard) {
          state.quiet += data.length / 16000;
        }
        if (state.heard && state.quiet > 1.5) finish();
      };
      source.connect(node);
      node.connect(ctx.destination);
      mic.current = state;
      setPartial('Listening via Local Whisper…');
      setPhase('listening');
    } catch {
      opts.onError('Microphone access denied. Check Windows Settings → Privacy → Microphone.');
      goIdle();
    }
  }, [finish, goIdle, opts, stopPlayback]);

  const toggle = useCallback(() => {
    if (phaseRef.current === 'idle') start();
    else if (phaseRef.current === 'listening') finish();
    else if (phaseRef.current === 'speaking') start();
    else stop();
  }, [finish, start, stop]);

  useEffect(() => window.spectrum.on('hotkey:talk', toggle), [toggle]);

  return {phase, level, partial, reply, toggle, stop, submit};
}
