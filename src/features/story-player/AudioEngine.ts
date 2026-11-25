import { resolveBgmUrl, resolveSeUrl, resolveVoiceUrl } from './assetMap';
import type { StoryTimeline } from './types';

export interface AudioTrackSpec {
  path: string;
  startSec: number;
  stopSec?: number;
  volume?: number;
  fadeInSec?: number;
  fadeOutSec?: number;
  loop?: boolean;
  kind: 'bgm' | 'se' | 'voice';
}

export class AudioEngine {
  private tracks: AudioTrackSpec[];
  private activeElements = new Map<number, HTMLAudioElement>();
  private lastSyncTime = -1;

  constructor(timeline: StoryTimeline) {
    this.tracks = this.buildTracks(timeline);
  }

  private buildTracks(timeline: StoryTimeline): AudioTrackSpec[] {
    const tracks: AudioTrackSpec[] = [];
    const activeBgm = new Map<string, AudioTrackSpec>();
    const activeSe = new Map<string, AudioTrackSpec>();
    const seenVoiceIds = new Set<string>();

    for (const ev of timeline.events) {
      if (ev.type === 'bgmPlay' || ev.type === 'bgmCrossfade') {
        if (ev.type === 'bgmCrossfade') {
          for (const prev of activeBgm.values()) {
            if (prev.stopSec === undefined) {
              prev.stopSec = ev.time + Math.max(0.1, ev.duration);
              prev.fadeOutSec = Math.max(0.1, ev.duration);
            }
          }
          activeBgm.clear();
        }
        const spec: AudioTrackSpec = {
          path: resolveBgmUrl(ev.trackId),
          startSec: ev.time,
          volume: Math.min(1, Math.max(0, ev.volume * 0.4)),
          fadeInSec: ev.duration > 0 ? ev.duration : undefined,
          loop: true,
          kind: 'bgm',
        };
        tracks.push(spec);
        activeBgm.set(ev.trackId, spec);
      } else if (ev.type === 'bgmStop') {
        const dur = ev.duration ?? 0;
        const targets = ev.trackId && activeBgm.has(ev.trackId)
          ? [activeBgm.get(ev.trackId)!]
          : Array.from(activeBgm.values());
        for (const t of targets) {
          t.stopSec = ev.time + dur;
          if (dur > 0) t.fadeOutSec = dur;
        }
        if (ev.trackId) activeBgm.delete(ev.trackId);
        else activeBgm.clear();
      } else if (ev.type === 'sePlay') {
        const spec: AudioTrackSpec = {
          path: resolveSeUrl(ev.soundId),
          startSec: ev.time,
          volume: Math.min(1, Math.max(0, ev.volume * 0.6)),
          fadeInSec: ev.duration && ev.duration > 0 ? ev.duration : undefined,
          loop: ev.soundId.includes('ambience'),
          kind: 'se',
        };
        tracks.push(spec);
        activeSe.set(ev.soundId, spec);
      } else if (ev.type === 'seStop') {
        const prev = activeSe.get(ev.soundId);
        if (prev) {
          prev.stopSec = ev.time + ev.duration;
          if (ev.duration > 0) prev.fadeOutSec = ev.duration;
          activeSe.delete(ev.soundId);
        }
      } else if (ev.type === 'message' && ev.voiceId) {
        if (!seenVoiceIds.has(ev.voiceId)) {
          seenVoiceIds.add(ev.voiceId);
          tracks.push({
            path: resolveVoiceUrl(ev.voiceId, ev.character),
            startSec: ev.time,
            volume: 1,
            loop: false,
            kind: 'voice',
          });
        }
      }
    }

    for (const bgm of activeBgm.values()) {
      if (bgm.stopSec === undefined) bgm.stopSec = timeline.duration;
    }
    for (const se of activeSe.values()) {
      if (se.loop && se.stopSec === undefined) se.stopSec = timeline.duration;
    }

    return tracks;
  }

  getAudioTracks(): AudioTrackSpec[] {
    return this.tracks;
  }

  private computeGain(track: AudioTrackSpec, timeSec: number): number {
    let gain = track.volume ?? 1;
    if (track.fadeInSec && track.fadeInSec > 0) {
      const elapsed = timeSec - track.startSec;
      if (elapsed < track.fadeInSec) {
        gain *= Math.max(0, Math.min(1, elapsed / track.fadeInSec));
      }
    }
    if (track.stopSec !== undefined && track.fadeOutSec && track.fadeOutSec > 0) {
      const remaining = track.stopSec - timeSec;
      if (remaining < track.fadeOutSec) {
        gain *= Math.max(0, Math.min(1, remaining / track.fadeOutSec));
      }
    }
    return Math.max(0, Math.min(1, gain));
  }

  syncPlayback(timeSec: number, playing: boolean, muted: boolean): void {
    const jumped = this.lastSyncTime < 0 || Math.abs(timeSec - this.lastSyncTime) > 0.6;
    this.lastSyncTime = timeSec;

    if (!playing || muted) {
      for (const el of this.activeElements.values()) {
        if (!el.paused) el.pause();
      }
      return;
    }

    this.tracks.forEach((track, idx) => {
      const end = track.stopSec ?? (track.kind === 'voice' ? track.startSec + 15 : track.startSec + 10);
      const inRange = timeSec >= track.startSec && timeSec < end;
      let el = this.activeElements.get(idx);

      if (!inRange) {
        if (el) {
          el.pause();
          el.src = '';
          this.activeElements.delete(idx);
        }
        return;
      }

      const desired = Math.max(0, timeSec - track.startSec);

      if (!el) {
        if (!track.loop && desired > 0.5 && !jumped) return;
        el = new Audio(track.path);
        el.loop = Boolean(track.loop);
        el.volume = this.computeGain(track, timeSec);
        const startOffset = desired;
        if (startOffset > 0.05) {
          el.addEventListener('loadedmetadata', () => {
            if (!el) return;
            if (!track.loop && startOffset >= el.duration) return;
            try {
              el.currentTime = track.loop && el.duration > 0 ? startOffset % el.duration : startOffset;
            } catch {
              // ignore
            }
          }, { once: true });
        }
        this.activeElements.set(idx, el);
        void el.play().catch(() => {});
        return;
      }

      el.volume = this.computeGain(track, timeSec);

      if (!track.loop && el.ended && !jumped) {
        return;
      }

      if (jumped && el.readyState >= 1) {
        const target = track.loop && el.duration > 0 ? desired % el.duration : desired;
        if (track.loop || target < el.duration) {
          try {
            el.currentTime = target;
          } catch {
            // ignore
          }
        }
      }

      if (el.paused && (track.loop || !el.ended)) {
        void el.play().catch(() => {});
      }
    });
  }

  dispose(): void {
    for (const el of this.activeElements.values()) {
      el.pause();
      el.src = '';
    }
    this.activeElements.clear();
  }
}
