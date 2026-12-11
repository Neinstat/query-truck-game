/**
 * Plays the game's sounds (src/audio/sound.ts) for what happens in the truck: the game reports
 * events through the bridge, and the app's own state says when a console opens, the Manager is
 * knocking, or the day is over. Audio starts with the player's first click or key (a browser rule).
 */
import { useEffect, useRef } from 'react';
import { sound, type SoundEffect } from '../audio/sound';
import type { TruckBridge } from '../game/truck/bridge';

export function useSound(
  bridge: TruckBridge,
  state: { knocking: boolean; consoleOpen: boolean; dayDone: boolean; paused: boolean },
): void {
  const { knocking, consoleOpen, dayDone, paused } = state;
  const openBefore = useRef<boolean | null>(null);

  // Audio may only start after the player's first click or key press.
  useEffect(() => {
    const start = () => sound.start();
    window.addEventListener('pointerdown', start, true);
    window.addEventListener('keydown', start, true);
    // iPad and iPhone only accept audio from a finished tap (touchend / click), not from pointerdown.
    window.addEventListener('touchend', start, true);
    window.addEventListener('click', start, true);
    // Every button clicks softly.
    const click = (e: Event) => {
      if (e.target instanceof Element && e.target.closest('button')) sound.play('click');
    };
    window.addEventListener('click', click, true);
    return () => {
      window.removeEventListener('pointerdown', start, true);
      window.removeEventListener('keydown', start, true);
      window.removeEventListener('touchend', start, true);
      window.removeEventListener('click', start, true);
      window.removeEventListener('click', click, true);
    };
  }, []);

  // What the game reports.
  useEffect(() => {
    const offs = [
      bridge.on('arrive', () => sound.play('arrive')),
      bridge.on('step', () => sound.play('step')),
      // A customer reaches the window and says hello.
      bridge.on('front', (f) => {
        if (f) window.setTimeout(() => sound.play('hello'), 300);
      }),
      bridge.on('weather', (rain) => sound.setRain(rain)),
      bridge.on('thunder', () => sound.thunder()),
      bridge.on('serve', () => {
        sound.play('sale');
        if (Math.random() < 0.6) window.setTimeout(() => sound.play('thanks'), 350);
      }),
      bridge.on('gaveUp', () => {
        sound.play('sigh');
        sound.play('gaveUp');
      }),
      bridge.on('door', (open) => {
        sound.play(open ? 'doorOpen' : 'doorClose');
        sound.setDoorOpen(open);
      }),
      // Outside the truck the street is clear; inside it is heard through the walls.
      bridge.on('outside', (o) => sound.setOutside(o)),
      // The window shutter going up opens the day (the dawn chorus the first time); closing up runs the shutter and the awning.
      bridge.on('shopOpen', (open) => {
        if (open && openBefore.current === false) {
          sound.play('shutterUp');
          window.setTimeout(() => sound.play('morning'), 500);
        }
        openBefore.current = open;
      }),
      bridge.on('packing', (on) => {
        if (!on) return;
        sound.play('shutterDown');
        sound.play('awning');
      }),
      // Every thing in the truck sounds like itself.
      bridge.on('use', (id) => {
        const s: Partial<Record<string, SoundEffect>> = {
          fridge: 'fridge',
          'stock-shelves': 'shelf',
          'menu-board': 'chalk',
          'recipe-shelf': 'binder',
          calendar: 'page',
          'guide-book': 'page',
          'badge-board': 'pin',
          phone: 'phone',
          database: 'keys',
          'shutter-lever': 'lever',
          'switch-inside': 'switch',
          'switch-outside': 'switch',
        };
        const effect = s[id];
        if (effect) sound.play(effect);
      }),
      bridge.on('lights', () => sound.play('equip')),
      bridge.on('pause', (p) => sound.setMuffled(p)),
    ];
    // The weather may have been sent before this hook listened.
    const rain = bridge.last('weather');
    if (rain !== undefined) sound.setRain(rain);
    const outside = bridge.last('outside');
    if (outside !== undefined) sound.setOutside(outside);
    return () => offs.forEach((off) => off());
  }, [bridge]);

  // The Manager knocks again now and then (every 16 s; owner, 11 Dec 2026: it was too often) until the door is opened.
  useEffect(() => {
    if (!knocking || consoleOpen || dayDone || paused) return;
    sound.play('knock');
    const timer = window.setInterval(() => sound.play('knock'), 16000);
    return () => window.clearInterval(timer);
  }, [knocking, consoleOpen, dayDone, paused]);

  // The tablet (or another console) opening and closing, and the end of the day.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) return;
    sound.play(consoleOpen ? 'open' : 'close');
  }, [consoleOpen]);
  useEffect(() => {
    if (!first.current && dayDone) sound.play('dayEnd');
  }, [dayDone]);
  useEffect(() => {
    first.current = false;
  }, []);
}
