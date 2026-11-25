import { Fragment, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { AudioEngine, type AudioTrackSpec } from '~/features/story-player/AudioEngine';
import { parseStoryTimeline } from '~/features/story-player/parser';
import { StorySceneEngine, type StoryFrameState } from '~/features/story-player/StorySceneEngine';

interface StoryPlayer {
  ready: Promise<void>;
  duration: number;
  commandsTotal: number;
  commandsParsed: number;
  seekTo: (time: number) => Promise<void>;
  getAudioTracks: () => AudioTrackSpec[];
  getState: () => StoryFrameState;
}

declare global {
  interface Window {
    __STORY_PLAYER__?: StoryPlayer;
  }
}

type ScriptSource = File | string;

function nextFrame() {
  return new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
}

function timecode(seconds: number) {
  const tenths = Math.round(seconds * 10);
  return `${Math.floor(tenths / 600)}:${((tenths % 600) / 10).toFixed(1).padStart(4, '0')}`;
}

function Overlay({ frame }: { frame: StoryFrameState }) {
  const { dialogue, fade } = frame;
  const wipe = fade.wipeProgress;

  return (
    <>
      {dialogue && (
        <div style={{ position: 'absolute', inset: 'auto 5% 6%', zIndex: 1, pointerEvents: 'none' }}>
          {dialogue.character && (
            <strong style={{ display: 'inline-block', background: '#242037', padding: '0.35em 1em', borderRadius: '0.4em 0.4em 0 0' }}>
              {dialogue.character}
            </strong>
          )}
          <div style={{ background: 'rgba(19, 17, 29, 0.92)', padding: '0.75em 1em', minHeight: '3.5em', lineHeight: 1.5 }}>
            {dialogue.text.split(/\[r\]|\r?\n/).map((line, index) => (
              <Fragment key={index}>{index > 0 && <br />}{line}</Fragment>
            ))}
          </div>
        </div>
      )}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute', inset: 0, zIndex: 2, pointerEvents: 'none',
          backgroundColor: `rgb(${fade.color.map((channel) => channel * 255).join(', ')})`,
          opacity: fade.opacity,
          clipPath: wipe === undefined ? undefined : `inset(0 ${(1 - wipe) * 100}% 0 0)`,
        }}
      />
    </>
  );
}

export function Page() {
  const [query] = useState(() => new URLSearchParams(window.location.search));
  const scriptUrl = query.get('script');
  const renderMode = query.get('render') === '1';
  const viewport = useRef<HTMLDivElement>(null);
  const [source, setSource] = useState<{ value: ScriptSource; revision: number } | null>(null);
  const [draft, setDraft] = useState('');
  const [frame, setFrame] = useState<StoryFrameState | null>(null);
  const [player, setPlayer] = useState<(StoryPlayer & { advance: (time: number) => Promise<void> }) | null>(null);
  const [error, setError] = useState('');
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const audio = useRef<AudioEngine | null>(null);
  const playback = useRef({ playing: false, muted: false });

  function pause() {
    playback.current.playing = false;
    audio.current?.syncPlayback(frame?.time ?? 0, false, playback.current.muted);
    setPlaying(false);
  }

  function loadScript(nextSource: ScriptSource) {
    pause();
    setError('');
    setFrame(null);
    setPlayer(null);
    setSource((previous) => ({ value: nextSource, revision: (previous?.revision ?? 0) + 1 }));
  }

  useEffect(() => {
    const container = viewport.current;
    if (!container || (!scriptUrl && source === null)) return;

    const abort = new AbortController();
    let engine: StorySceneEngine | undefined;
    let sound: AudioEngine | undefined;
    let observer: ResizeObserver | undefined;
    let queue = Promise.resolve();

    const api: StoryPlayer = {
      ready: initialize(container),
      duration: 0,
      commandsTotal: 0,
      commandsParsed: 0,
      seekTo: (time) => advance(time, true),
      getAudioTracks: () => sound?.getAudioTracks() ?? [],
      getState: () => {
        if (!engine) throw new Error('Story player is still loading');
        return engine.getState();
      },
    };

    function advance(time: number, waitForPaint = false) {
      const next = queue.then(async () => {
        await api.ready;
        if (abort.signal.aborted || !engine) return;
        const state = await engine.seekTo(time);
        if (abort.signal.aborted) return;
        if (!renderMode) sound?.syncPlayback(state.time, playback.current.playing, playback.current.muted);
        if (waitForPaint) {
          flushSync(() => setFrame(state));
          await nextFrame();
        } else {
          setFrame(state);
        }
      });
      queue = next.catch(() => {});
      return next;
    }

    async function initialize(container: HTMLDivElement) {
      const localSource = source?.value;
      const script = scriptUrl
        ? await fetch(scriptUrl, { signal: abort.signal }).then((response) => {
          if (!response.ok) throw new Error(`Script request failed (${response.status})`);
          return response.text();
        })
        : await (typeof localSource === 'string' ? Promise.resolve(localSource) : localSource?.text());
      if (abort.signal.aborted || script === undefined) return;

      const timeline = parseStoryTimeline(script);
      engine = new StorySceneEngine(container, timeline);
      sound = new AudioEngine(timeline);
      audio.current = sound;
      await engine.init();
      if (abort.signal.aborted) return;

      observer = new ResizeObserver(([entry]) => {
        engine?.resize(entry.contentRect.width, entry.contentRect.height);
      });
      observer.observe(container);
      engine.resize(container.clientWidth, container.clientHeight);
      const initialFrame = await engine.seekTo(0);
      if (abort.signal.aborted) return;

      api.duration = timeline.duration;
      api.commandsTotal = timeline.commandsTotal;
      api.commandsParsed = timeline.commandsParsed;
      flushSync(() => {
        setFrame(initialFrame);
        setPlayer({ ...api, advance });
      });
      await nextFrame();
    }

    window.__STORY_PLAYER__ = api;
    void api.ready.catch((cause: unknown) => {
      if (!abort.signal.aborted) setError(cause instanceof Error ? cause.message : String(cause));
    });

    return () => {
      abort.abort();
      observer?.disconnect();
      sound?.dispose();
      audio.current = null;
      void api.ready.catch(() => {}).then(() => queue).then(() => engine?.dispose());
      if (window.__STORY_PLAYER__ === api) delete window.__STORY_PLAYER__;
    };
  }, [scriptUrl, source, renderMode]);

  useEffect(() => {
    if (renderMode || !player || !playing) return;

    let cancelled = false;
    let animation = 0;
    const startTime = performance.now();
    const offset = player.getState().time;

    async function tick(now: number) {
      if (cancelled || !player || !playback.current.playing) return;

      const time = Math.min(player.duration, offset + (now - startTime) / 1000);
      try {
        await player.advance(time);
      } catch (cause) {
        if (cancelled) return;
        setError(cause instanceof Error ? cause.message : String(cause));
        stop(time);
        return;
      }
      if (cancelled) return;
      if (time < player.duration) animation = requestAnimationFrame(tick);
      else stop(time);
    }

    function stop(time: number) {
      playback.current.playing = false;
      audio.current?.syncPlayback(time, false, playback.current.muted);
      setPlaying(false);
    }

    animation = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(animation);
    };
  }, [player, playing, renderMode]);

  async function play() {
    if (!player || !frame) return;
    try {
      playback.current.playing = true;
      const start = frame.time >= player.duration ? 0 : frame.time;
      audio.current?.syncPlayback(start, true, muted);
      if (start !== frame.time) await player.seekTo(start);
      if (playback.current.playing) setPlaying(true);
    } catch (cause) {
      pause();
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  }

  const [scrubTime, setScrubTime] = useState<number | null>(null);
  const pendingSeek = useRef<number | null>(null);
  const seekingNow = useRef(false);

  function seek(time: number) {
    pause();
    setScrubTime(time);
    pendingSeek.current = time;
    if (seekingNow.current || !player) return;

    const drain = async () => {
      seekingNow.current = true;
      try {
        while (pendingSeek.current !== null) {
          const target = pendingSeek.current;
          pendingSeek.current = null;
          await player.seekTo(target);
        }
      } catch (cause: unknown) {
        setError(cause instanceof Error ? cause.message : String(cause));
      } finally {
        seekingNow.current = false;
        setScrubTime(null);
      }
    };
    void drain();
  }

  function toggleMute() {
    playback.current.muted = !muted;
    audio.current?.syncPlayback(frame?.time ?? 0, playback.current.playing, !muted);
    setMuted(!muted);
  }

  const showInput = !scriptUrl && (!renderMode || source === null || Boolean(error));

  return (
    <main style={renderMode ? { position: 'fixed', inset: 0, zIndex: 2147483647, overflow: 'auto', background: '#000', color: '#fff' } : undefined}>
      {showInput && (
        <form
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            const file = event.dataTransfer.files[0];
            if (file) loadScript(file);
          }}
          onSubmit={(event) => {
            event.preventDefault();
            if (draft.trim()) loadScript(draft);
          }}
          style={{ display: 'grid', gap: '0.5rem', marginBottom: '1rem' }}
        >
          <label htmlFor="story-script">Paste a story script or drop a script file here</label>
          <textarea id="story-script" rows={4} value={draft} onChange={(event) => setDraft(event.target.value)} />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
            <input type="file" aria-label="Open story script file" onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) loadScript(file);
              event.target.value = '';
            }} />
            <button type="submit" disabled={!draft.trim()}>Load script</button>
          </div>
        </form>
      )}
      <div style={{
        position: 'relative', width: '100%', height: renderMode && !showInput ? '100vh' : undefined,
        aspectRatio: renderMode && !showInput ? undefined : '16 / 9',
        overflow: 'hidden', background: '#000', color: '#fff', containerType: 'inline-size',
      }}>
        <div key={source?.revision} ref={viewport} style={{ position: 'absolute', inset: 0 }} />
        {!frame && !error && (scriptUrl || source !== null) && (
          <p role="status" style={{ position: 'absolute', inset: '1rem' }}>Loading story…</p>
        )}
        {error && <p role="alert" style={{ position: 'absolute', inset: '1rem', zIndex: 3, pointerEvents: 'none' }}>{error}</p>}
        <div style={{ fontSize: 'clamp(0.75rem, 2.4cqw, 2rem)' }}>
          {frame && <Overlay frame={frame} />}
        </div>
      </div>
      {!renderMode && player && frame && (
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.75rem', paddingBlock: '0.75rem' }}>
          <button type="button" disabled={player.duration <= 0} onClick={playing ? pause : play}>{playing ? 'Pause' : 'Play'}</button>
          <input
            aria-label="Seek"
            type="range"
            min={0}
            max={player.duration}
            step={0.1}
            value={scrubTime ?? frame.time}
            disabled={player.duration <= 0}
            onChange={(event) => seek(event.target.valueAsNumber)}
            style={{ flex: '1 1 12rem', cursor: 'pointer' }}
          />
          <span style={{ fontVariantNumeric: 'tabular-nums' }}>{timecode(frame.time)} / {timecode(player.duration)}</span>
          <button type="button" onClick={toggleMute}>{muted ? 'Unmute' : 'Mute'}</button>
          <span>{player.commandsParsed} / {player.commandsTotal} commands parsed</span>
        </div>
      )}
    </main>
  );
}
