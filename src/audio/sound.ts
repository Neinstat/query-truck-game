/**
 * Sound design (docs/GAME_DESIGN.md §7): every sound is made in the browser with the Web Audio API —
 * no audio files, so nothing to license. Plain TypeScript (no React, no Three.js): the app plays
 * sounds when the game tells it something happened (through the bridge) or when the player acts.
 *
 * - Ambience: the city's low hum and the sounds of the day's place (birds in the park, wheels
 *   and clacks at the skatepark with traffic overhead, the school bell and a bouncing ball,
 *   waves and gulls at the harbour, a murmuring market and the fountain on the square); rain (a
 *   hiss, drops pattering on the truck's roof, and thunder in heavy rain), louder the harder it
 *   rains.
 * - The radio in the truck (radio.ts): music made on the fly — lo-fi, bossa nova, chiptune, or off.
 * - Effects: a customer arriving, a sale (the till), a right or wrong answer, a lesson card, the
 *   Manager's knock, the back door, footsteps, and soft clicks for menus.
 *
 * Browsers only start audio after the player clicks or presses a key, so `start()` is called
 * from the first click (the title screen's Start button). The volume and mute switch are saved.
 */

import type { PlaceId } from '../sql-core/truck/places';
import { Radio, STATIONS, type Station, type StationId } from './radio';

export type SoundEffect =
  | 'arrive'
  | 'sale'
  | 'correct'
  | 'wrong'
  | 'run'
  | 'knock'
  | 'door'
  | 'step'
  | 'click'
  | 'open'
  | 'close'
  | 'gaveUp'
  | 'angry'
  | 'lesson'
  | 'dayEnd'
  | 'xp'
  | 'buy'
  | 'cheat'
  | 'equip'
  | 'talk'
  | 'doorOpen'
  | 'doorClose'
  | 'shutterUp'
  | 'shutterDown'
  | 'awning'
  | 'lever'
  | 'switch'
  | 'fridge'
  | 'shelf'
  | 'page'
  | 'pin'
  | 'phone'
  | 'keys'
  | 'chalk'
  | 'binder'
  | 'sigh'
  | 'hello'
  | 'thanks'
  | 'morning';

const SETTINGS_KEY = 'query-truck.sound';

/** How busy each place sounds: the square is full of talk, the park is quiet. */
const DENSITY: Record<PlaceId, number> = { park: 1, school: 1.4, skatepark: 1.4, harbour: 1.2, square: 1.9 };

/** The sound groups with their own volume in the menu. */
export type Channel = 'music' | 'ambience' | 'effects';

type Settings = { volume: number; muted: boolean; station: StationId } & Record<Channel, number>;

const level = (v: unknown, fallback: number) => (typeof v === 'number' ? Math.min(1, Math.max(0, v)) : fallback);

function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const s = JSON.parse(raw) as Partial<Settings>;
      return {
        volume: level(s.volume, 0.7),
        music: level(s.music, 0.7),
        ambience: level(s.ambience, 0.6),
        effects: level(s.effects, 0.8),
        muted: s.muted === true,
        station: STATIONS.some((st) => st.id === s.station) ? (s.station as StationId) : 'lofi',
      };
    }
  } catch {
    // Storage can be blocked (private windows): use the defaults.
  }
  return { volume: 0.7, muted: false, station: 'lofi', music: 0.7, ambience: 0.6, effects: 0.8 };
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfx!: GainNode;
  private ambience!: GainNode;
  private noise!: AudioBuffer;
  private brown!: AudioBuffer;
  private rainLow!: GainNode;
  private radio: Radio | null = null;
  private musicBus!: GainNode;
  private cityHum!: GainNode;
  private settings: Settings = loadSettings();
  private rain = 0;
  /** True while the game is paused (menus, consoles): the street is heard quieter, as if muffled. */
  private muffled = false;
  private muffle!: BiquadFilterNode;
  /** The player is inside the truck (the street is heard through its walls) and whether its back door stands open. */
  private inside = true;
  private doorOpen = false;
  private timers: number[] = [];
  private place: PlaceId = 'park';
  /** A steady bed of sound for the place (waves, a crowd, traffic), faded by setPlace. */
  private bed!: GainNode;
  private bedFilter!: BiquadFilterNode;
  private listeners = new Set<() => void>();
  /** The last variant of each sound that has several, so the same one never plays twice in a row (nothing gets repetitive). */
  private lastVariant = new Map<string, number>();
  private water!: GainNode;

  get volume(): number {
    return this.settings.volume;
  }

  get muted(): boolean {
    return this.settings.muted;
  }

  /** Called whenever the volume or mute switch changes (for the menu). */
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Start the audio (must follow a click or key press). Safe to call more than once. */
  start(): void {
    if (typeof window === 'undefined') return;
    this.unlockIos();
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.connect(ctx.destination);
    this.applyVolume();
    // A gentle limiter so many sounds at once never clip.
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.ratio.value = 6;
    limiter.connect(this.master);
    this.sfx = ctx.createGain();
    this.sfx.gain.value = 0.9 * this.settings.effects;
    this.sfx.connect(limiter);
    this.muffle = ctx.createBiquadFilter();
    this.muffle.type = 'lowpass';
    this.muffle.frequency.value = 18000;
    this.muffle.connect(limiter);
    this.ambience = ctx.createGain();
    this.ambience.gain.value = 0.8 * this.settings.ambience;
    this.ambience.connect(this.muffle);
    this.noise = this.makeNoise(2, false);
    this.brown = this.makeNoise(4, true);
    this.startAmbience();
    this.applyRoom();
    // The radio plays inside the truck: never muffled by menus.
    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = this.settings.music;
    this.musicBus.connect(limiter);
    this.radio = new Radio(ctx, this.musicBus, this.noise);
    this.radio.tune(this.settings.station);
  }

  private silent: HTMLAudioElement | null = null;

  /**
   * iPhone and iPad (owner, 11 Dec 2026: no sound on an iPad): Safari keeps Web Audio silent while the ringer switch is on
   * silent, unless a media element is playing, so a silent looping clip is played to make the page a "playback" page
   * (and `audioSession` says so where it exists). Called on every tap, it also wakes a context the system has suspended.
   */
  private unlockIos(): void {
    try {
      const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
      if (session) session.type = 'playback';
      if (!this.silent) {
        const rate = 8000;
        const n = rate / 5;
        const wav = new DataView(new ArrayBuffer(44 + n * 2));
        const w = (o: number, t: string) => [...t].forEach((c, i) => wav.setUint8(o + i, c.charCodeAt(0)));
        w(0, 'RIFF'); wav.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
        wav.setUint32(16, 16, true); wav.setUint16(20, 1, true); wav.setUint16(22, 1, true);
        wav.setUint32(24, rate, true); wav.setUint32(28, rate * 2, true); wav.setUint16(32, 2, true); wav.setUint16(34, 16, true);
        w(36, 'data'); wav.setUint32(40, n * 2, true);
        const audio = new Audio(URL.createObjectURL(new Blob([wav], { type: 'audio/wav' })));
        audio.loop = true;
        audio.volume = 0.01;
        this.silent = audio;
      }
      if (this.silent.paused) void this.silent.play().catch(() => undefined);
    } catch {
      // No audio element (or blocked): the Web Audio path alone is used.
    }
  }

  /** The radio's station (the saved one until the audio has started). */
  get station(): Station {
    return this.radio?.current ?? STATIONS.find((s) => s.id === this.settings.station)!;
  }

  /** Turn the radio to the next station (the last one is off). */
  nextStation(): Station {
    this.start();
    const station = this.radio ? this.radio.next() : this.station;
    this.settings = { ...this.settings, station: station.id };
    this.saveAndApply();
    return station;
  }

  /** The volume of one group of sounds (0–1). */
  mix(channel: Channel): number {
    return this.settings[channel];
  }

  setMix(channel: Channel, value: number): void {
    this.settings = { ...this.settings, [channel]: level(value, 0.7) };
    if (this.ctx) {
      const t = this.ctx.currentTime;
      if (channel === 'music') this.musicBus.gain.setTargetAtTime(this.settings.music, t, 0.05);
      if (channel === 'effects') this.sfx.gain.setTargetAtTime(0.9 * this.settings.effects, t, 0.05);
      if (channel === 'ambience') this.applyRoom();
    }
    this.saveAndApply();
  }

  setVolume(volume: number): void {
    this.settings = { ...this.settings, volume: Math.min(1, Math.max(0, volume)) };
    this.saveAndApply();
  }

  setMuted(muted: boolean): void {
    this.settings = { ...this.settings, muted };
    this.saveAndApply();
  }

  /** Where the truck parks today: changes the background sounds. */
  setPlace(place: PlaceId): void {
    this.place = place;
    this.applyBed();
  }

  private applyBed(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // Waves at the harbour, a crowd on the square, traffic under the overpass.
    // No constant noise (owner, 10 Dec 2026: it made the head ache): only a very soft bed, and what a place is known for comes as
    // separate, pleasant sounds (placeSound). The harbour's waves swell slowly.
    const beds: Record<PlaceId, { gain: number; freq: number; q: number; water: number }> = {
      park: { gain: 0.015, freq: 650, q: 0.5, water: 0 },
      skatepark: { gain: 0.05, freq: 160, q: 0.7, water: 0 },
      school: { gain: 0.012, freq: 520, q: 0.6, water: 0 },
      harbour: { gain: 0.1, freq: 420, q: 0.4, water: 0 },
      square: { gain: 0.012, freq: 800, q: 1.0, water: 0 },
    };
    const b = beds[this.place];
    this.bed.gain.setTargetAtTime(b.gain, t, 0.5);
    this.bedFilter.frequency.setTargetAtTime(b.freq, t, 0.5);
    this.bedFilter.Q.value = b.q;
    this.water.gain.setTargetAtTime(b.water, t, 0.5);
  }

  /** How hard it rains (0–1), from the game. */
  setRain(amount: number): void {
    this.rain = Math.min(1, Math.max(0, amount));
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.rainLow.gain.setTargetAtTime(this.rain * 0.16, t, 1.2);
    // Rain covers part of the city's rumble.
    this.cityHum.gain.setTargetAtTime(0.04 * (1 - this.rain * 0.5), t, 1);
  }

  /** Menus and consoles muffle the street (and stop footsteps). */
  setMuffled(muffled: boolean): void {
    this.muffled = muffled;
    this.applyRoom();
  }

  /** Inside the truck the street is heard through its walls: duller and quieter; outside, or with the back door open, it is clear. */
  setOutside(outside: boolean): void {
    this.inside = !outside;
    this.applyRoom();
  }

  setDoorOpen(open: boolean): void {
    this.doorOpen = open;
    this.applyRoom();
  }

  private applyRoom(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const walls = this.inside && !this.doorOpen; // shut in
    const ajar = this.inside && this.doorOpen; // door open: half way
    const freq = this.muffled ? 700 : walls ? 750 : ajar ? 3200 : 18000;
    const level = this.muffled ? 0.5 : walls ? 0.5 : ajar ? 0.7 : 0.8;
    this.muffle.frequency.setTargetAtTime(freq, t, 0.25);
    this.ambience.gain.setTargetAtTime(level * this.settings.ambience, t, 0.3);
  }

  play(effect: SoundEffect): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime + 0.005;
    switch (effect) {
      case 'arrive': {
        // A soft chime, like a shop door's sensor: one of three little melodies.
        const notes = [[880, 1318.5], [784, 1174.7], [987.8, 1318.5, 1568]][this.variant('arrive', 3)];
        notes.forEach((f, i) => this.tone(f, t + i * 0.12, 0.5, 0.1, 'sine'));
        break;
      }
      case 'sale': {
        // The till: a bright bell, coins, and a drawer.
        this.tone(1567.98, t, 0.9, 0.16, 'triangle');
        this.tone(2349.3, t, 0.7, 0.07, 'sine');
        this.tone(3135.96, t + 0.02, 0.4, 0.04, 'sine');
        for (let i = 0; i < 6; i++) this.tone(3800 + Math.random() * 1800, t + 0.12 + i * 0.045, 0.12, 0.05, 'square');
        this.noiseBurst(t + 0.03, 0.12, 0.12, 'bandpass', 1500, 1.2);
        break;
      }
      case 'correct': {
        // A rising synth arpeggio, in one of three keys.
        const root = [523.25, 587.33, 493.88][this.variant('correct', 3)];
        [1, 1.2599, 1.4983, 2].forEach((m, i) => this.tone(root * m, t + i * 0.07, 0.35, 0.1, 'sawtooth', 2400));
        break;
      }
      case 'wrong': {
        // A low double buzz, or a falling "bonk".
        if (this.variant('wrong', 2) === 0) {
          this.tone(130.8, t, 0.18, 0.14, 'square', 900);
          this.tone(123.5, t + 0.2, 0.28, 0.14, 'square', 900);
        } else {
          this.slide(220, 110, t, 0.35, 0.14, 'square', 800);
          this.tone(98, t + 0.3, 0.25, 0.1, 'triangle');
        }
        break;
      }
      case 'run':
        // A short terminal blip when a query runs.
        this.tone(1200, t, 0.06, 0.05, 'square', 3000);
        this.tone(1800, t + 0.05, 0.05, 0.04, 'square', 3000);
        break;
      case 'knock':
        // Three knocks on the metal door, twice.
        for (const start of [0, 0.75]) {
          for (let i = 0; i < 3; i++) this.knock(t + start + i * 0.17);
        }
        break;
      case 'door':
        // The door's latch and a hydraulic hiss.
        this.noiseBurst(t, 0.05, 0.3, 'bandpass', 2200, 3);
        this.noiseBurst(t + 0.05, 0.5, 0.12, 'highpass', 3000, 0.7, true);
        this.tone(90, t, 0.25, 0.15, 'sine');
        break;
      case 'doorOpen':
        // The latch clunks, the hinges creak, and the air outside comes in.
        this.noiseBurst(t, 0.05, 0.3, 'bandpass', 2000, 3);
        this.tone(120, t, 0.12, 0.16, 'sine');
        this.slide(210, 330, t + 0.08, 0.55, 0.05, 'sawtooth', 700);
        this.slide(250, 380, t + 0.1, 0.5, 0.03, 'sawtooth', 900);
        this.noiseBurst(t + 0.15, 0.7, 0.07, 'highpass', 2500, 0.6, true);
        break;
      case 'doorClose':
        // A heavy swing, the thud against the frame and the latch.
        this.slide(300, 200, t, 0.35, 0.04, 'sawtooth', 700);
        this.tone(62, t + 0.34, 0.3, 0.3, 'sine');
        this.noiseBurst(t + 0.34, 0.1, 0.22, 'lowpass', 700, 1);
        this.noiseBurst(t + 0.44, 0.04, 0.2, 'bandpass', 2400, 4);
        this.tone(1900, t + 0.45, 0.04, 0.05, 'square', 4000);
        break;
      case 'shutterUp':
        this.rattle(t, 0.7, 0.9);
        this.tone(75, t + 0.55, 0.2, 0.14, 'sine');
        break;
      case 'shutterDown':
        this.rattle(t, 6.2, 1.1);
        this.tone(70, t, 6, 0.06, 'sawtooth', 160);
        this.tone(55, t + 6.2, 0.3, 0.25, 'sine');
        this.noiseBurst(t + 6.2, 0.12, 0.2, 'lowpass', 900, 1);
        break;
      case 'awning':
        // Canvas folding and the poles creaking.
        for (let i = 0; i < 5; i++) this.noiseBurst(t + 1 + i * 0.7, 0.5, 0.13, 'bandpass', 700 + Math.random() * 500, 0.8, true);
        this.slide(180, 260, t + 1, 1.2, 0.03, 'sawtooth', 500);
        this.slide(240, 170, t + 2.6, 1.1, 0.03, 'sawtooth', 500);
        this.tone(95, t + 4.6, 0.2, 0.12, 'sine');
        break;
      case 'lever':
        // A heavy steel lever: a clunk and a ring.
        this.tone(78, t, 0.22, 0.25, 'sine');
        this.noiseBurst(t, 0.07, 0.2, 'lowpass', 1200, 1);
        this.tone(620, t + 0.02, 0.4, 0.05, 'triangle');
        this.tone(930, t + 0.02, 0.3, 0.03, 'sine');
        break;
      case 'switch':
        this.tone(1900, t, 0.018, 0.08, 'square', 5000);
        this.tone(1300, t + 0.045, 0.02, 0.06, 'square', 4000);
        this.noiseBurst(t, 0.03, 0.1, 'bandpass', 3000, 2);
        break;
      case 'fridge':
        // The rubber seal lets go with a sigh, a bottle or two clink, the motor hums up.
        this.noiseBurst(t, 0.3, 0.14, 'lowpass', 350, 0.8, true);
        this.slide(900, 600, t + 0.05, 0.12, 0.025, 'sine');
        for (let i = 0; i < 2 + this.variant('fridge', 2); i++) this.tone(2300 + Math.random() * 900, t + 0.3 + i * 0.09, 0.12, 0.05, 'triangle');
        this.tone(58, t + 0.1, 0.8, 0.06, 'sawtooth', 140);
        break;
      case 'shelf':
        // Cans and boxes shifted along a metal shelf.
        for (let i = 0; i < 4; i++) this.noiseBurst(t + i * 0.07, 0.09, 0.09, 'bandpass', 2400 + Math.random() * 1500, 1.5);
        this.tone(380 + Math.random() * 80, t + 0.12, 0.14, 0.07, 'triangle');
        this.tone(260, t + 0.28, 0.1, 0.05, 'sine');
        break;
      case 'page':
        // A leaf of paper turned over.
        this.noiseBurst(t, 0.2, 0.09, 'highpass', 3500, 0.7, true);
        this.noiseBurst(t + 0.22, 0.08, 0.05, 'bandpass', 4500, 1.5);
        break;
      case 'pin':
        this.noiseBurst(t, 0.03, 0.12, 'bandpass', 1800, 2);
        this.tone(1400, t, 0.04, 0.05, 'triangle');
        this.noiseBurst(t + 0.2, 0.1, 0.05, 'highpass', 4000, 0.7, true);
        break;
      case 'phone': {
        // A bell-phone: two short double rings, then the receiver lifted.
        for (const start of [0, 0.55]) for (let i = 0; i < 8; i++) this.tone(i % 2 ? 1400 : 1100, t + start + i * 0.035, 0.04, 0.05, 'square', 3500);
        this.noiseBurst(t + 1.25, 0.05, 0.12, 'lowpass', 1500, 1);
        break;
      }
      case 'keys':
        for (let i = 0; i < 5; i++) this.noiseBurst(t + i * (0.06 + Math.random() * 0.05), 0.025, 0.13, 'bandpass', 2000 + Math.random() * 1500, 2);
        this.tone(1500, t + 0.4, 0.07, 0.04, 'sine');
        break;
      case 'chalk':
        for (let i = 0; i < 3; i++) this.noiseBurst(t + i * 0.11, 0.09, 0.14, 'bandpass', 5200 + Math.random() * 800, 3);
        break;
      case 'binder':
        // A heavy binder pulled out: a thud and its two rings snapping.
        this.tone(95, t, 0.12, 0.14, 'sine');
        this.noiseBurst(t, 0.1, 0.1, 'lowpass', 900, 1);
        this.tone(2600, t + 0.14, 0.03, 0.05, 'square', 5000);
        this.tone(2100, t + 0.19, 0.03, 0.05, 'square', 5000);
        break;
      case 'sigh': {
        // A customer who gave up: a disappointed "aww", a "hmph" or a tut and a breath out.
        const v = this.variant('sigh', 3);
        if (v === 0) {
          this.voice(t, 300, 185, [[800, 6], [1250, 8]], 0.55, 0.09);
          this.breath(t + 0.35, 0.5, 0.05);
        } else if (v === 1) {
          this.voice(t, 220, 160, [[500, 7], [1100, 6]], 0.4, 0.08);
          this.breath(t + 0.05, 0.4, 0.07);
        } else {
          this.noiseBurst(t, 0.03, 0.14, 'bandpass', 3200, 5);
          this.noiseBurst(t + 0.15, 0.03, 0.12, 'bandpass', 3000, 5);
          this.voice(t + 0.35, 250, 170, [[700, 6], [1300, 8]], 0.45, 0.07);
          this.breath(t + 0.55, 0.4, 0.04);
        }
        break;
      }
      case 'hello': {
        const v = this.variant('hello', 2);
        if (v === 0) this.voice(t, 230, 300, [[700, 7], [1500, 8]], 0.22, 0.14);
        else this.voice(t, 260, 330, [[450, 7], [1900, 8]], 0.26, 0.14);
        break;
      }
      case 'thanks':
        this.voice(t, 250, 240, [[600, 7], [1100, 7]], 0.18, 0.12);
        this.voice(t + 0.22, 300, 220, [[500, 7], [1700, 8]], 0.3, 0.12);
        break;
      case 'morning':
        this.dawn(t);
        break;
      case 'step':
        if (this.muffled) return;
        // Boots on the truck's metal floor.
        this.noiseBurst(t, 0.07, 0.09 + Math.random() * 0.03, 'lowpass', 500 + Math.random() * 200, 1);
        this.tone(70 + Math.random() * 15, t, 0.08, 0.08, 'sine');
        break;
      case 'click':
        this.tone(2200, t, 0.03, 0.05, 'square', 5000);
        break;
      case 'talk':
        // The story's text blip (9.16): a soft, short retro tick while a line types out.
        this.tone(520 + Math.random() * 90, t, 0.04, 0.025, 'square', 1800);
        break;
      case 'open':
        // The tablet wakes up.
        this.tone(660, t, 0.12, 0.07, 'sine');
        this.tone(990, t + 0.06, 0.18, 0.07, 'sine');
        break;
      case 'close':
        this.tone(990, t, 0.1, 0.06, 'sine');
        this.tone(660, t + 0.05, 0.14, 0.06, 'sine');
        break;
      case 'gaveUp':
        // A falling tone: someone walked away.
        this.slide(520, 260, t, 0.5, 0.1, 'triangle');
        break;
      case 'angry':
        // Two sharp low buzzes: a customer is about to leave.
        this.tone(220, t, 0.14, 0.09, 'sawtooth');
        this.tone(196, t + 0.18, 0.2, 0.09, 'sawtooth');
        break;
      case 'lesson':
        [392, 523.25, 659.25].forEach((f, i) => this.tone(f, t + i * 0.1, 0.6, 0.07, 'triangle'));
        break;
      case 'xp':
        // A tiny bright pling as a star lands on the XP counter.
        this.tone(1318.5, t, 0.18, 0.07, 'sine');
        this.tone(1975.5, t + 0.05, 0.25, 0.05, 'triangle');
        break;
      case 'buy':
        // A till bell and coins: "ka-ching".
        this.tone(1568, t, 0.5, 0.09, 'triangle');
        this.tone(2093, t + 0.07, 0.7, 0.08, 'triangle');
        this.noiseBurst(t, 0.12, 0.05, 'highpass', 6000, 1, true);
        this.noiseBurst(t + 0.11, 0.18, 0.045, 'highpass', 7000, 1, true);
        break;
      case 'cheat':
        // A cheeky rising arpeggio.
        [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, t + i * 0.055, 0.22, 0.06, 'square'));
        break;
      case 'equip':
        this.tone(660, t, 0.12, 0.07, 'triangle');
        this.tone(880, t + 0.07, 0.18, 0.06, 'triangle');
        break;
      case 'dayEnd':
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => this.tone(f, t + i * 0.12, 1.2, 0.08, 'triangle'));
        break;
    }
  }

  /** Thunder after a lightning flash: a crack, then a long, low rumble. */
  thunder(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime + 0.3 + Math.random() * 0.8;
    this.noiseBurst(t, 0.4, 0.15, 'lowpass', 900, 0.7, false, this.ambience);
    const src = ctx.createBufferSource();
    src.buffer = this.brown;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(400, t);
    filter.frequency.exponentialRampToValueAtTime(90, t + 4);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.45, t + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 4.5);
    src.connect(filter).connect(gain).connect(this.ambience);
    src.start(t);
    src.stop(t + 4.6);
  }

  // ── Ambience ─────────────────────────────────────────────────────────────────────────

  private startAmbience(): void {
    const ctx = this.ctx!;
    // The city: a very low, quiet rumble far away.
    this.cityHum = ctx.createGain();
    this.cityHum.gain.value = 0.04;
    this.cityHum.connect(this.ambience);
    const city = this.loop(this.brown);
    const cityFilter = ctx.createBiquadFilter();
    cityFilter.type = 'lowpass';
    cityFilter.frequency.value = 260;
    city.connect(cityFilter).connect(this.cityHum);

    // Rain: a soft, muffled patter heard through the truck's roof (no bright hiss), silent
    // until it rains; single drops on top come from roofDrops().
    this.rainLow = ctx.createGain();
    this.rainLow.gain.value = 0;
    this.rainLow.connect(this.ambience);
    const patter = this.loop(this.brown);
    const patterFilter = ctx.createBiquadFilter();
    patterFilter.type = 'lowpass';
    patterFilter.frequency.value = 750;
    patter.connect(patterFilter).connect(this.rainLow);

    // The place's steady bed of sound, with a slow swell (waves, a crowd breathing).
    this.bed = ctx.createGain();
    this.bed.gain.value = 0;
    this.bedFilter = ctx.createBiquadFilter();
    this.bedFilter.type = 'bandpass';
    const swell = ctx.createGain();
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.12;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.45;
    lfo.connect(lfoGain).connect(swell.gain);
    swell.gain.value = 0.6;
    lfo.start();
    this.loop(this.brown).connect(this.bedFilter).connect(swell).connect(this.bed).connect(this.ambience);
    // Running water (the square's fountain, a pond, the harbour's lapping): a soft hiss.
    this.water = ctx.createGain();
    this.water.gain.value = 0;
    const waterFilter = ctx.createBiquadFilter();
    waterFilter.type = 'highpass';
    waterFilter.frequency.value = 2800;
    this.loop(this.noise).connect(waterFilter).connect(this.water).connect(this.ambience);
    this.applyBed();

    // Drops on the roof, the place's own sounds, a passing car or siren: scheduled at random.
    this.every(() => 70 + Math.random() * 120, () => this.roofDrops());
    this.every(() => (1500 + Math.random() * 3500) / DENSITY[this.place], () => this.placeSound());
  }

  /** A few raindrops tapping the truck's roof (more the harder it rains). */
  private roofDrops(): void {
    if (this.rain <= 0.02 || !this.ctx) return;
    // Soft "plips": a tiny falling tone per drop, quiet and scattered left and right.
    const count = Math.random() < this.rain ? 1 + Math.floor(this.rain * 2) : 0;
    for (let i = 0; i < count; i++) {
      const t = this.ctx.currentTime + Math.random() * 0.08;
      const f = 1100 + Math.random() * 1300;
      this.slide(f, f * 0.55, t, 0.05, 0.008 + Math.random() * 0.012, 'sine', undefined, Math.random() * 1.4 - 0.7, this.ambience);
    }
  }

  /** Now and then, a sound that belongs to today's place (quieter in the rain). Each place has many, none twice in a row. */
  private placeSound(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    const dry = 1 - this.rain * 0.7;
    const lists: Record<PlaceId, [string, number, (t: number) => void][]> = {
      park: [
        ['birds', 3 * dry, (x) => this.birds(x)],
        ['trill', 1.5 * dry, (x) => this.trill(x)],
        ['dog', 1.2 * dry, (x) => this.dog(x)],
        ['wind', 2, (x) => this.wind(x)],
        ['coo', 1, (x) => this.coo(x)],
        ['kids', 1, (x) => this.kids(x)],
        ['bike', 0.5, (x) => this.bikeBell(x)],
        ['fly', 0.5, () => this.flyBy()],
      ],
      school: [
        ['kids', 3, (x) => this.kids(x)],
        ['babble', 1.2, (x) => this.crowd(x, 3, 0.03, 330)],
        ['ball', 2, (x) => this.ballBounces(x)],
        ['whistle', 1, (x) => this.whistle(x)],
        ['bell', 0.5, (x) => this.schoolBell(x)],
        ['birds', 1 * dry, (x) => this.birds(x)],
        ['laugh', 1, (x) => this.laugh(x, 480)],
      ],
      skatepark: [
        ['skate', 3, (x) => this.skate(x)],
        ['grind', 2, (x) => this.grind(x)],
        ['lorry', 2, () => this.flyBy(true)],
        ['car', 2, () => this.flyBy()],
        ['honk', 1, (x) => this.honk(x)],
        ['cheer', 0.5, (x) => this.crowd(x, 2, 0.03, 250)],
        ['clack', 2, (x) => this.clack(x)],
      ],
      harbour: [
        ['gull', 3 * dry, (x) => this.gull(x)],
        ['buoy', 1.2, (x) => this.buoyBell(x)],
        ['clink', 2, (x) => this.clink(x)],
        ['horn', 0.7, (x) => this.shipHorn(x)],
        ['crane', 0.8, (x) => this.craneClang(x)],
        ['voices', 0.6, (x) => this.crowd(x, 2, 0.025, 150)],
        ['engine', 0.8, () => this.flyBy(true)],
      ],
      square: [
        ['talk', 1.2, (x) => this.crowd(x, 2, 0.03, 220)],
        ['laugh', 1, (x) => this.laugh(x, 330)],
        ['fountain', 2.5, (x) => this.trickle(x)],
        ['pigeon', 1.5 * dry, (x) => this.coo(x)],
        ['guitar', 2.2, (x) => this.busker(x)],
        ['bell', 0.6, (x) => this.towerBell(x)],
        ['scooter', 1.5, () => this.flyBy()],
        ['dog', 0.7 * dry, (x) => this.dog(x)],
        ['birds', 1 * dry, (x) => this.birds(x)],
        ['cart', 0.8, (x) => this.clink(x)],
      ],
    };
    const list = lists[this.place];
    const total = list.reduce((n, e) => n + e[1], 0);
    let r = Math.random() * total;
    let index = 0;
    for (let i = 0; i < list.length; i++) {
      r -= list[i][1];
      if (r <= 0) {
        index = i;
        break;
      }
    }
    // Never the same sound twice in a row.
    if (this.lastVariant.get('place') === index) index = (index + 1) % list.length;
    this.lastVariant.set('place', index);
    list[index][2](t);
  }

  /** A few quick chirps. */
  private birds(t: number): void {
    const base = 2600 + Math.random() * 1600;
    const pan = Math.random() * 1.6 - 0.8;
    for (let i = 0; i < 2 + Math.floor(Math.random() * 4); i++) {
      this.slide(base, base * (1.2 + Math.random() * 0.4), t + i * 0.13, 0.09, 0.025, 'sine', undefined, pan, this.ambience);
    }
  }

  /** Skateboard wheels rolling past, then the clack of a trick. */
  private skate(t: number): void {
    this.noiseBurst(t, 1.6, 0.07, 'bandpass', 350, 0.8, true, this.ambience);
    this.noiseBurst(t + 1.5, 0.05, 0.22, 'bandpass', 1600, 2, false, this.ambience);
    this.noiseBurst(t + 1.75, 0.06, 0.18, 'bandpass', 1200, 2, false, this.ambience);
  }

  /** A basketball bouncing a few times. */
  private ballBounces(t: number): void {
    for (let i = 0; i < 4; i++) {
      this.slide(160, 80, t + i * 0.42, 0.1, 0.09 - i * 0.012, 'sine', undefined, 0.3, this.ambience);
    }
  }

  /** The school bell, far off. */
  private schoolBell(t: number): void {
    for (let i = 0; i < 6; i++) this.slide(1046.5, 1040, t + i * 0.25, 0.22, 0.03, 'triangle', undefined, -0.4, this.ambience);
  }

  /** A gull's call: a few falling cries. */
  private gull(t: number): void {
    const pan = Math.random() * 1.6 - 0.8;
    for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) {
      this.slide(1500 + Math.random() * 300, 900, t + i * 0.28, 0.22, 0.035, 'sawtooth', 2200, pan, this.ambience);
    }
  }

  /** A ship's horn across the water. */
  private shipHorn(t: number): void {
    this.slide(110, 108, t, 2.2, 0.08, 'sawtooth', 380, -0.5, this.ambience);
    this.slide(138.6, 136, t, 2.2, 0.05, 'sawtooth', 380, -0.5, this.ambience);
  }

  /** A car or scooter passing by, panning from one side to the other. */
  private flyBy(heavy = false): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    const length = (heavy ? 4 : 2.8) + Math.random() * 1.5;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.4;
    filter.frequency.setValueAtTime(500, t);
    filter.frequency.linearRampToValueAtTime(1400, t + length * 0.5);
    filter.frequency.linearRampToValueAtTime(380, t + length);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(heavy ? 0.22 : 0.13, t + length * 0.5);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    const pan = ctx.createStereoPanner();
    const from = Math.random() < 0.5 ? -1 : 1;
    pan.pan.setValueAtTime(from, t);
    pan.pan.linearRampToValueAtTime(-from, t + length);
    // A low engine whine under the whoosh.
    const engine = ctx.createOscillator();
    engine.type = 'sawtooth';
    engine.frequency.setValueAtTime(heavy ? 70 : 140, t);
    engine.frequency.linearRampToValueAtTime(heavy ? 95 : 190, t + length * 0.5);
    engine.frequency.linearRampToValueAtTime(heavy ? 60 : 110, t + length);
    const engineGain = ctx.createGain();
    engineGain.gain.value = 0.12;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 500;
    src.connect(filter).connect(gain);
    engine.connect(engineFilter).connect(engineGain).connect(gain);
    gain.connect(pan).connect(this.ambience);
    src.start(t);
    src.stop(t + length);
    engine.start(t);
    engine.stop(t + length);
  }

  // ── Voices and the sounds of the places ─────────────────────────────────────────────────

  /** One of `count` variants, never the same as the last time for this sound. */
  private variant(key: string, count: number): number {
    let v = Math.floor(Math.random() * count);
    if (v === this.lastVariant.get(key)) v = (v + 1) % count;
    this.lastVariant.set(key, v);
    return v;
  }

  /** A human-ish vowel: a buzzing pitch through two or three formant filters (what makes "aww" or "mm-hm" sound like a voice). */
  private voice(t: number, from: number, to: number, formants: [number, number][], length: number, volume: number, pan = 0, out: AudioNode = this.sfx): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, to), t + length);
    const vibrato = ctx.createOscillator();
    vibrato.frequency.value = 5 + Math.random() * 2;
    const vibratoGain = ctx.createGain();
    vibratoGain.gain.value = from * 0.012;
    vibrato.connect(vibratoGain).connect(osc.frequency);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    // The formant filters take most of the buzz away; far-off voices in the places are kept soft and rounded.
    const far = out === this.ambience;
    gain.gain.exponentialRampToValueAtTime(volume * (far ? 0.9 : 3), t + Math.min(0.08, length * 0.35));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    const soften = ctx.createBiquadFilter();
    soften.type = 'lowpass';
    soften.frequency.value = far ? 1800 : 5000;
    gain.connect(soften).connect(panner).connect(out);
    for (const [f, q] of formants) {
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = f;
      band.Q.value = Math.min(q, far ? 3 : q);
      osc.connect(band).connect(gain);
    }
    osc.start(t);
    vibrato.start(t);
    osc.stop(t + length + 0.05);
    vibrato.stop(t + length + 0.05);
  }

  /** A breath: soft filtered noise that swells and fades. */
  private breath(t: number, length: number, volume: number): void {
    this.noiseBurst(t, length, volume, 'bandpass', 1600, 0.7, true);
  }

  /** The rattle of a roller shutter: many quick metallic ticks and a clanking slat sound. */
  private rattle(t: number, length: number, volume: number): void {
    const step = 0.045;
    for (let i = 0; i * step < length; i++) {
      this.noiseBurst(t + i * step, 0.04, 0.06 * volume * (0.6 + Math.random() * 0.6), 'bandpass', 1800 + Math.random() * 1800, 2.5);
      if (i % 5 === 0) this.tone(300 + Math.random() * 120, t + i * step, 0.05, 0.03 * volume, 'triangle');
    }
  }

  /** The start of the day: a dawn chorus of different birds, a far-off cock crow and a church bell striking. */
  private dawn(t: number): void {
    for (let i = 0; i < 7; i++) this.birds(t + i * 0.7 + Math.random() * 0.4);
    this.trill(t + 0.5);
    this.trill(t + 2.2);
    this.coo(t + 3);
    // A cock crow, far away: four rising and falling cries.
    [[420, 640, 0.25], [520, 700, 0.25], [560, 760, 0.3], [700, 330, 0.7]].reduce((at, [a, b, len]) => {
      this.voice(t + 1 + at, a, b, [[900, 6], [1800, 8]], len, 0.035, 0.7, this.ambience);
      return at + len + 0.04;
    }, 0);
    this.bellStrike(t + 3.5, 330, 0.05, 0.9);
  }

  /** A bell: a few inharmonic partials that ring and fade. */
  private bellStrike(t: number, freq: number, volume: number, pan: number): void {
    const ratios = [1, 2.4, 3.01, 4.2, 5.4];
    ratios.forEach((r, i) => this.slide(freq * r, freq * r * 0.998, t, 3 - i * 0.4, volume / (i + 1.2), 'sine', undefined, pan, this.ambience));
  }

  /** A short call of different small birds: a quick trill of identical notes. */
  private trill(t: number): void {
    const base = 3200 + Math.random() * 1400;
    const pan = Math.random() * 1.6 - 0.8;
    for (let i = 0; i < 6 + Math.floor(Math.random() * 6); i++) this.slide(base, base * 1.05, t + i * 0.055, 0.04, 0.02, 'sine', undefined, pan, this.ambience);
  }

  /** A pigeon's low "coo-roo-coo". */
  private coo(t: number): void {
    const pan = Math.random() * 1.6 - 0.8;
    this.voice(t, 300, 250, [[500, 5], [900, 5]], 0.28, 0.035, pan, this.ambience);
    this.voice(t + 0.3, 330, 270, [[500, 5], [900, 5]], 0.22, 0.03, pan, this.ambience);
    this.voice(t + 0.58, 290, 230, [[500, 5], [900, 5]], 0.4, 0.035, pan, this.ambience);
  }

  /** A dog barking in the distance: two or three woofs. */
  private dog(t: number): void {
    const pan = Math.random() * 1.6 - 0.8;
    const big = Math.random() < 0.5;
    const woofs = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < woofs; i++) {
      const at = t + i * (0.32 + Math.random() * 0.1);
      this.voice(at, big ? 220 : 380, big ? 130 : 240, [[big ? 600 : 800, 5], [big ? 1100 : 1500, 6]], 0.16, 0.07, pan, this.ambience);
      this.noiseBurst(at, 0.08, 0.04, 'bandpass', 1200, 1.5, false, this.ambience);
    }
  }

  /** Wind going through the leaves (or along the quay). */
  private wind(t: number): void {
    this.noiseBurst(t, 1.2 + Math.random() * 1.2, 0.06, 'bandpass', 1400 + Math.random() * 900, 0.6, true, this.ambience);
  }

  /** Children somewhere playing: short, high calls that rise and fall. */
  private kids(t: number): void {
    const pan = Math.random() * 1.6 - 0.8;
    for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) {
      const f = 420 + Math.random() * 250;
      this.voice(t + i * (0.2 + Math.random() * 0.25), f, f * (1.2 + Math.random() * 0.3), [[900, 6], [2200, 8]], 0.18 + Math.random() * 0.15, 0.03 + Math.random() * 0.02, pan + (Math.random() - 0.5) * 0.3, this.ambience);
    }
  }

  /** A laugh: "ha-ha-ha" falling. */
  private laugh(t: number, pitch: number): void {
    const pan = Math.random() * 1.6 - 0.8;
    const n = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) this.voice(t + i * 0.13, pitch * (1 - i * 0.05), pitch * (0.9 - i * 0.05), [[800, 5], [1300, 6]], 0.1, 0.045 * (1 - i * 0.1), pan, this.ambience);
  }

  /** Several people talking: short murmured syllables, each in its own voice and place. */
  private crowd(t: number, people: number, volume: number, pitch: number): void {
    const vowels: [number, number][][] = [[[700, 6], [1200, 7]], [[500, 6], [1800, 8]], [[400, 6], [900, 6]], [[600, 6], [1500, 8]]];
    for (let p = 0; p < people; p++) {
      const f = pitch * (0.7 + Math.random() * 0.7);
      const pan = Math.random() * 1.8 - 0.9;
      const phrase = 2 + Math.floor(Math.random() * 4);
      let at = t + Math.random() * 0.8;
      for (let i = 0; i < phrase; i++) {
        const len = 0.09 + Math.random() * 0.16;
        this.voice(at, f * (0.95 + Math.random() * 0.2), f * (0.85 + Math.random() * 0.25), vowels[Math.floor(Math.random() * vowels.length)], len, volume * (0.6 + Math.random() * 0.6), pan, this.ambience);
        at += len + 0.03 + Math.random() * 0.1;
      }
    }
  }

  /** A bicycle bell: two bright rings. */
  private bikeBell(t: number): void {
    const pan = Math.random() * 1.6 - 0.8;
    for (let i = 0; i < 2; i++) {
      this.slide(2900, 2880, t + i * 0.16, 0.5, 0.03, 'sine', undefined, pan, this.ambience);
      this.slide(4300, 4280, t + i * 0.16, 0.3, 0.012, 'sine', undefined, pan, this.ambience);
    }
  }

  /** A PE teacher's whistle: two short blasts. */
  private whistle(t: number): void {
    for (const at of [0, 0.3]) this.slide(2400, 2600, t + at, 0.2, 0.03, 'sine', undefined, -0.3, this.ambience);
  }

  /** A skateboard grinding along a rail. */
  private grind(t: number): void {
    this.noiseBurst(t, 0.12, 0.2, 'bandpass', 1500, 2, false, this.ambience); // the pop
    this.noiseBurst(t + 0.2, 0.7, 0.12, 'bandpass', 900 + Math.random() * 400, 3.5, true, this.ambience);
    this.noiseBurst(t + 0.95, 0.06, 0.2, 'bandpass', 1300, 2, false, this.ambience);
  }

  /** A board flipping and landing: clacks. */
  private clack(t: number): void {
    const n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) this.noiseBurst(t + i * (0.12 + Math.random() * 0.1), 0.05, 0.16, 'bandpass', 1100 + Math.random() * 900, 2.5, false, this.ambience);
  }

  /** A car horn on the road above. */
  private honk(t: number): void {
    const pan = Math.random() * 1.6 - 0.8;
    const f = 380 + Math.random() * 90;
    this.slide(f, f, t, 0.35, 0.035, 'square', 900, pan, this.ambience);
    this.slide(f * 1.26, f * 1.26, t, 0.35, 0.03, 'square', 900, pan, this.ambience);
  }

  /** A buoy bell tolling out on the water. */
  private buoyBell(t: number): void {
    this.bellStrike(t, 520, 0.035, -0.6);
    if (Math.random() < 0.6) this.bellStrike(t + 1.4, 520, 0.03, -0.6);
  }

  /** Rope and metal clinking on masts and the quay. */
  private clink(t: number): void {
    const pan = Math.random() * 1.6 - 0.8;
    for (let i = 0; i < 2 + Math.floor(Math.random() * 4); i++) this.slide(3500 + Math.random() * 1500, 3200, t + i * (0.18 + Math.random() * 0.25), 0.07, 0.02, 'triangle', undefined, pan, this.ambience);
  }

  /** A crane or container clanging on the pier. */
  private craneClang(t: number): void {
    this.slide(190, 180, t, 1.2, 0.05, 'triangle', 900, 0.5, this.ambience);
    this.noiseBurst(t, 0.1, 0.12, 'bandpass', 700, 2, false, this.ambience);
  }

  /** A fountain: a soft, irregular shower of tiny water drops (never a steady hiss). */
  private trickle(t: number): void {
    const pan = Math.random() * 0.8 - 0.4;
    for (let i = 0; i < 14 + Math.floor(Math.random() * 10); i++) {
      const f = 1400 + Math.random() * 2200;
      this.slide(f, f * 0.6, t + i * (0.05 + Math.random() * 0.12), 0.06, 0.007 + Math.random() * 0.007, 'sine', undefined, pan, this.ambience);
    }
  }

  /** A street musician picking a guitar: a short run of plucked notes. */
  private busker(t: number): void {
    const scale = [220, 246.9, 277.2, 329.6, 370, 440];
    const pan = 0.5;
    let at = t;
    for (let i = 0; i < 5 + Math.floor(Math.random() * 4); i++) {
      const f = scale[Math.floor(Math.random() * scale.length)] * (Math.random() < 0.3 ? 2 : 1);
      this.slide(f, f * 0.995, at, 0.7, 0.035, 'triangle', 1800, pan, this.ambience);
      this.slide(f * 2, f * 1.99, at, 0.25, 0.012, 'sine', undefined, pan, this.ambience);
      at += [0.22, 0.22, 0.44][Math.floor(Math.random() * 3)];
    }
  }

  /** A clock tower striking: a few slow strokes. */
  private towerBell(t: number): void {
    const n = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) this.bellStrike(t + i * 1.6, 262, 0.04, -0.5);
  }

  // ── Building blocks ─────────────────────────────────────────────────────────────────

  private makeNoise(seconds: number, brown: boolean): AudioBuffer {
    const ctx = this.ctx!;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      if (brown) {
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.5;
      } else data[i] = white;
    }
    return buffer;
  }

  private loop(buffer: AudioBuffer): AudioBufferSourceNode {
    const src = this.ctx!.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.start();
    return src;
  }

  /** Run something again and again after a random wait. */
  private every(wait: () => number, run: () => void): void {
    const next = () => {
      this.timers.push(
        window.setTimeout(() => {
          run();
          next();
        }, wait()),
      );
    };
    next();
  }

  private tone(freq: number, t: number, length: number, volume: number, type: OscillatorType, lowpass?: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    let node: AudioNode = osc;
    if (lowpass) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      node = osc.connect(filter);
    }
    node.connect(gain).connect(this.sfx);
    osc.start(t);
    osc.stop(t + length + 0.05);
  }

  private slide(
    from: number,
    to: number,
    t: number,
    length: number,
    volume: number,
    type: OscillatorType,
    lowpass?: number,
    pan = 0,
    out: AudioNode = this.sfx,
  ): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + length);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    let node: AudioNode = osc;
    if (lowpass) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      node = osc.connect(filter);
    }
    if (pan) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      node.connect(gain).connect(p).connect(out);
    } else node.connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + length + 0.05);
  }

  private noiseBurst(
    t: number,
    length: number,
    volume: number,
    type: BiquadFilterType,
    freq: number,
    q: number,
    swell = false,
    out: AudioNode = this.sfx,
  ): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + (swell ? length * 0.4 : 0.004));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    src.connect(filter).connect(gain).connect(out);
    // Start somewhere random in the noise, so bursts don't all sound the same.
    src.loop = true;
    src.start(t, Math.max(0, Math.random() * (this.noise.duration - length - 0.1)));
    src.stop(t + length + 0.02);
  }

  private knock(t: number): void {
    this.tone(95, t, 0.16, 0.35, 'sine');
    this.tone(190, t, 0.08, 0.12, 'triangle');
    this.noiseBurst(t, 0.06, 0.25, 'lowpass', 900, 1);
  }

  private applyVolume(): void {
    if (!this.ctx) return;
    // A curve, so the slider's low end is still useful.
    const v = this.settings.muted ? 0 : Math.pow(this.settings.volume, 1.6);
    this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  }

  private saveAndApply(): void {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      // Not saved (storage blocked): it still applies for this visit.
    }
    this.applyVolume();
    this.listeners.forEach((l) => l());
  }
}

/** The game's one sound engine. */
export const sound = new SoundEngine();
