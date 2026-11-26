import {
  DEFAULT_SOUND_ASSETS,
  DEFAULT_SOUND_SETTINGS,
  SOUND_SETTINGS_STORAGE_KEY,
  type SoundAssetDefinition,
  type SoundAssetMap,
  type SoundEventName,
} from './soundConfig.ts';
import { playTemporaryPlaceholderSound } from './temporaryPlaceholderSynth.ts';

export interface SoundSettings {
  readonly enabled: boolean;
  /** Volume (0..1) for general board sound effects (select, move, capture, checkmate, invalid) */
  readonly volume: number;
  /** Independent volume (0..1) for check notifications (still respects global `enabled` mute) */
  readonly checkVolume: number;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface PlayedSoundRecord {
  readonly event: SoundEventName;
  readonly source: 'authentic_file' | 'wooden_composite_file' | 'temporary_placeholder';
  readonly timestamp: number;
  readonly effectiveVolume: number;
  readonly sequenceKey: string | null;
}

export interface SoundManagerOptions {
  assets?: Partial<Record<SoundEventName, Partial<SoundAssetDefinition>>>;
  storage?: StorageLike | null;
  storageKey?: string;
  debounceMs?: number;
  now?: () => number;
}

function clampVolume(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(1, value));
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore restricted storage access
  }
  return null;
}

function getAudioContextConstructor(): (new () => AudioContext) | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: new () => AudioContext;
    webkitAudioContext?: new () => AudioContext;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

function mergeAssets(
  overrides?: Partial<Record<SoundEventName, Partial<SoundAssetDefinition>>>
): SoundAssetMap {
  const result = { ...DEFAULT_SOUND_ASSETS };
  if (!overrides) return result;
  for (const key of Object.keys(overrides) as SoundEventName[]) {
    const patch = overrides[key];
    if (patch) {
      result[key] = { ...result[key], ...patch, event: key };
    }
  }
  return result;
}

function normalizeSequenceKey(moveSequenceId?: string | number | null): string | null {
  if (moveSequenceId === undefined || moveSequenceId === null) return null;
  return String(moveSequenceId);
}

/**
 * Independent Xiangqi SoundManager (Sound effects ONLY — zero voice/speech/TTS).
 *
 * - Completely decoupled from React UI, @xiangqi-social/xiangqi-engine, and WebRTC voice chat.
 * - Plays authentic pre-decoded Xiangqi MP3 assets from `/sounds/` when configured.
 * - Provides independent check notification volume (`setCheckVolume`) while always respecting
 *   the global sound mute setting (`setEnabled(false)`).
 * - Deduplicates move, capture, check, and checkmate playback by move ID / sequence number
 *   so React re-renders or repeated state snapshots never replay audio.
 * - Persists `enabled`, `volume`, and `checkVolume` in localStorage across page reloads.
 */
export class SoundManager {
  private assets: SoundAssetMap;
  private storage: StorageLike | null;
  private storageKey: string;
  private debounceMs: number;
  private now: () => number;

  private enabled: boolean;
  private volume: number;
  private checkVolume: number;

  private audioContext: AudioContext | null = null;
  private decodedBuffers = new Map<string, AudioBuffer>();
  private loadingBuffers = new Map<string, Promise<AudioBuffer | null>>();
  private failedSources = new Set<string>();

  private lastPlayedAt = new Map<SoundEventName, number>();
  private lastSequenceByEvent = new Map<SoundEventName, string>();
  private lastPlayedRecord: PlayedSoundRecord | null = null;
  private listeners = new Set<() => void>();

  constructor(options: SoundManagerOptions = {}) {
    this.assets = mergeAssets(options.assets);
    this.storage = options.storage === undefined ? getDefaultStorage() : options.storage;
    this.storageKey = options.storageKey ?? SOUND_SETTINGS_STORAGE_KEY;
    this.debounceMs = options.debounceMs ?? 35;
    this.now = options.now ?? (() => Date.now());

    const persisted = this.loadSettings();
    this.enabled = persisted.enabled;
    this.volume = persisted.volume;
    this.checkVolume = persisted.checkVolume;
  }

  // ---------------------------------------------------------------------------
  // Public playback API (supports optional moveId/sequence deduplication)
  // ---------------------------------------------------------------------------

  playSelect(): boolean {
    return this.playEvent('piece_select');
  }

  playMove(moveSequenceId?: string | number): boolean {
    return this.playEvent('piece_move', moveSequenceId);
  }

  playCapture(moveSequenceId?: string | number): boolean {
    return this.playEvent('piece_capture', moveSequenceId);
  }

  playCheck(moveSequenceId?: string | number): boolean {
    return this.playEvent('check', moveSequenceId);
  }

  playCheckmate(outcome: 'win' | 'lose' = 'win', moveSequenceId?: string | number): boolean {
    return this.playEvent(outcome === 'lose' ? 'checkmate_lose' : 'checkmate_win', moveSequenceId);
  }

  playInvalidMove(): boolean {
    return this.playEvent('invalid_move');
  }

  /** Clears per-match sequence deduplication when starting a fresh match */
  resetMatchSequenceTracking(): void {
    this.lastSequenceByEvent.clear();
  }

  // ---------------------------------------------------------------------------
  // Settings & persistence (independent from Voice Chat volume/mute)
  // ---------------------------------------------------------------------------

  setVolume(volume: number): void {
    const next = clampVolume(volume, DEFAULT_SOUND_SETTINGS.volume);
    if (next === this.volume) return;
    this.volume = next;
    this.saveSettings();
    this.notify();
  }

  setCheckVolume(volume: number): void {
    const next = clampVolume(volume, DEFAULT_SOUND_SETTINGS.checkVolume);
    if (next === this.checkVolume) return;
    this.checkVolume = next;
    this.saveSettings();
    this.notify();
  }

  setEnabled(enabled: boolean): void {
    const next = Boolean(enabled);
    if (next === this.enabled) return;
    this.enabled = next;
    this.saveSettings();
    this.notify();
  }

  getVolume(): number {
    return this.volume;
  }

  getCheckVolume(): number {
    return this.checkVolume;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  getSettings(): SoundSettings {
    return {
      enabled: this.enabled,
      volume: this.volume,
      checkVolume: this.checkVolume,
    };
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  // ---------------------------------------------------------------------------
  // Configurable asset manifest & diagnostics
  // ---------------------------------------------------------------------------

  configureAssets(overrides: Partial<Record<SoundEventName, Partial<SoundAssetDefinition>>>): void {
    this.assets = mergeAssets({ ...this.assets, ...overrides });
    this.failedSources.clear();
    if (this.audioContext) {
      this.preload();
    }
  }

  getAssetManifest(): Readonly<SoundAssetMap> {
    return this.assets;
  }

  getMissingAssets(): readonly SoundAssetDefinition[] {
    return (Object.values(this.assets) as SoundAssetDefinition[]).filter(
      (asset) => asset.status === 'temporary_placeholder' || !asset.src
    );
  }

  getDerivedWoodenAssets(): readonly SoundAssetDefinition[] {
    return (Object.values(this.assets) as SoundAssetDefinition[]).filter(
      (asset) => asset.status === 'wooden_composite'
    );
  }

  getLastPlayedRecord(): PlayedSoundRecord | null {
    return this.lastPlayedRecord;
  }

  /**
   * Unlocks Web Audio on the first user gesture and preloads authentic MP3 files
   * into memory for zero-latency synchronization with board animations.
   */
  unlock(): void {
    const ctx = this.ensureAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {
        // Browser may still require a direct gesture; next interaction will retry
      });
    }
    this.preload();
  }

  preload(): void {
    for (const asset of Object.values(this.assets) as SoundAssetDefinition[]) {
      if (asset.src && !this.decodedBuffers.has(asset.src) && !this.failedSources.has(asset.src)) {
        void this.loadAudioBuffer(asset.src);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Internal playback & loading
  // ---------------------------------------------------------------------------

  private getChannelVolume(event: SoundEventName): number {
    return event === 'check' ? this.checkVolume : this.volume;
  }

  private playEvent(event: SoundEventName, moveSequenceId?: string | number): boolean {
    // Always respect global sound mute first
    if (!this.enabled) {
      return false;
    }

    const channelVolume = this.getChannelVolume(event);
    if (channelVolume <= 0) {
      return false;
    }

    // Deduplicate by move ID / sequence number so re-renders or repeated check states never replay
    const sequenceKey = normalizeSequenceKey(moveSequenceId);
    if (sequenceKey !== null && this.lastSequenceByEvent.get(event) === sequenceKey) {
      return false;
    }

    const timestamp = this.now();
    const prevTime = this.lastPlayedAt.get(event);
    if (prevTime !== undefined && timestamp - prevTime < this.debounceMs) {
      return false;
    }
    this.lastPlayedAt.set(event, timestamp);
    if (sequenceKey !== null) {
      this.lastSequenceByEvent.set(event, sequenceKey);
    }

    const asset = this.assets[event];
    const effectiveVolume = clampVolume(channelVolume * asset.gain, 0);

    // Case 1: Configured local wooden audio file exists and has not failed
    if (asset.src && !this.failedSources.has(asset.src)) {
      this.lastPlayedRecord = {
        event,
        source: asset.status === 'wooden_composite' ? 'wooden_composite_file' : 'authentic_file',
        timestamp,
        effectiveVolume,
        sequenceKey,
      };
      this.playAuthenticAudio(asset, effectiveVolume);
      return true;
    }

    // Case 2: Only allow placeholder synthesis for events explicitly flagged as temporary_placeholder
    if (asset.status !== 'temporary_placeholder') {
      return false;
    }

    this.lastPlayedRecord = {
      event,
      source: 'temporary_placeholder',
      timestamp,
      effectiveVolume,
      sequenceKey,
    };
    this.playPlaceholder(event, effectiveVolume);
    return true;
  }

  private playAuthenticAudio(asset: SoundAssetDefinition, effectiveVolume: number): void {
    const src = asset.src;
    if (!src) return;

    const ctx = this.ensureAudioContext();
    if (ctx) {
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }

      const cached = this.decodedBuffers.get(src);
      if (cached) {
        this.playBuffer(ctx, cached, effectiveVolume);
        return;
      }

      // Kick off buffer decode for subsequent moves while playing immediately via HTMLAudioElement
      void this.loadAudioBuffer(src);
    }

    if (typeof Audio !== 'undefined') {
      try {
        const audio = new Audio(src);
        audio.volume = effectiveVolume;
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            // Autoplay restriction or decode error — ignore silently without breaking gameplay
          });
        }
      } catch {
        // Fallback silently in non-browser environments
      }
    }
  }

  private playBuffer(ctx: AudioContext, buffer: AudioBuffer, effectiveVolume: number): void {
    const source = ctx.createBufferSource();
    const gainNode = ctx.createGain();
    source.buffer = buffer;
    gainNode.gain.setValueAtTime(clampVolume(effectiveVolume, 0), ctx.currentTime);
    source.connect(gainNode);
    gainNode.connect(ctx.destination);
    source.start(0);
  }

  private playPlaceholder(event: SoundEventName, effectiveVolume: number): void {
    const ctx = this.ensureAudioContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      void ctx
        .resume()
        .then(() => {
          playTemporaryPlaceholderSound(ctx, ctx.destination, event, effectiveVolume);
        })
        .catch(() => {});
      return;
    }

    playTemporaryPlaceholderSound(ctx, ctx.destination, event, effectiveVolume);
  }

  private ensureAudioContext(): AudioContext | null {
    if (this.audioContext) return this.audioContext;
    const Ctor = getAudioContextConstructor();
    if (!Ctor) return null;

    try {
      this.audioContext = new Ctor();
      return this.audioContext;
    } catch {
      return null;
    }
  }

  private loadAudioBuffer(src: string): Promise<AudioBuffer | null> {
    const existing = this.loadingBuffers.get(src);
    if (existing) return existing;
    if (typeof fetch !== 'function') return Promise.resolve(null);

    const ctx = this.ensureAudioContext();
    if (!ctx) return Promise.resolve(null);

    const promise = fetch(src)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        return res.arrayBuffer();
      })
      .then((arrayBuffer) => ctx.decodeAudioData(arrayBuffer.slice(0)))
      .then((decoded) => {
        this.decodedBuffers.set(src, decoded);
        return decoded;
      })
      .catch(() => {
        this.failedSources.add(src);
        return null;
      })
      .finally(() => {
        this.loadingBuffers.delete(src);
      });

    this.loadingBuffers.set(src, promise);
    return promise;
  }

  private loadSettings(): SoundSettings {
    if (!this.storage) return { ...DEFAULT_SOUND_SETTINGS };
    try {
      const raw = this.storage.getItem(this.storageKey);
      if (!raw) return { ...DEFAULT_SOUND_SETTINGS };
      const parsed = JSON.parse(raw) as Partial<SoundSettings>;
      return {
        enabled:
          typeof parsed.enabled === 'boolean' ? parsed.enabled : DEFAULT_SOUND_SETTINGS.enabled,
        volume:
          typeof parsed.volume === 'number'
            ? clampVolume(parsed.volume, DEFAULT_SOUND_SETTINGS.volume)
            : DEFAULT_SOUND_SETTINGS.volume,
        checkVolume:
          typeof parsed.checkVolume === 'number'
            ? clampVolume(parsed.checkVolume, DEFAULT_SOUND_SETTINGS.checkVolume)
            : DEFAULT_SOUND_SETTINGS.checkVolume,
      };
    } catch {
      return { ...DEFAULT_SOUND_SETTINGS };
    }
  }

  private saveSettings(): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(
        this.storageKey,
        JSON.stringify({
          enabled: this.enabled,
          volume: this.volume,
          checkVolume: this.checkVolume,
        })
      );
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }

  private notify(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}

export const soundManager = new SoundManager();
