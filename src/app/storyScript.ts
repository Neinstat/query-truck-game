import type { PixelScene } from './pixel/scenes';
import type { Focus, Stage } from '../game/garage/garageRules';
import { STORY_ID } from './locales/id/story';

/**
 * The opening story (9.16, owner's request 29 Nov 2026): you leave your nine-to-five job because Grandpa asks
 * you to carry on his business, a food truck. He gives you the truck (no buying it), in his garage.
 * Told like a pixel-art visual novel: one line at a time, at the player's pace, with the speaker's portrait.
 * `{name}` is the player's name, asked inside the story. English first; Indonesian in locales/id/story.ts
 * with the same beats in the same order.
 */

/** Where a beat is shown: a pixel-art backdrop, or the 3D garage with the truck. */
export type StoryScene = PixelScene | 'garage';
export type Speaker = 'narrator' | 'you' | 'grandpa' | 'manager';

/** Extras shown over the picture: the phone ringing or in a call (Grandpa), or something to inspect (the letter). */
export type BeatExtra = {
  phone?: 'ring' | 'call' | 'end';
  inspect?: 'letter';
  /** In the garage: how far the meeting has got (who stands where, who walks in). */
  stage?: Stage;
  /** In the garage: where the camera looks (default: at whoever speaks); `free` leaves the view to the player. */
  look?: Focus;
  /** A hint over the picture: the player may drag to look round. */
  hint?: 'look';
};

export type StoryBeat = BeatExtra &
  (
  | { kind: 'line'; scene: StoryScene; who: Speaker; text: string }
  /** The player types their name here; `text` is the question. */
  | { kind: 'name'; scene: StoryScene; who: Speaker; text: string }
  /** The player picks a reply; the speaker answers it. */
  | { kind: 'choice'; scene: StoryScene; who: Speaker; text: string; replies: { label: string; answer: string }[] }
  );

export const STORY_EN: StoryBeat[] = [
  { kind: 'line', scene: 'office-day', who: 'narrator', text: 'Tuesday, 15:30. The office is full: keyboards clacking, phones ringing, a printer that never stops.' },
  { kind: 'line', scene: 'office-day', who: 'narrator', text: 'Colleagues come and go. A meeting here, a coffee there. Nobody looks up.' },
  { kind: 'line', scene: 'office-evening', who: 'narrator', text: 'The hours slide by. The sun gets low, and one by one, people pack up and go home.' },
  { kind: 'line', scene: 'office-night', who: 'narrator', text: 'Tuesday, 18:42. The office is empty again. Everyone went home, except you.' },
  { kind: 'line', scene: 'office-night', who: 'narrator', text: 'The same desk, the same grey spreadsheet, since nine this morning. Like every day.' },
  { kind: 'name', scene: 'office-night', who: 'narrator', text: 'Before we go on… what is your name?' },
  { kind: 'line', scene: 'office-night', who: 'you', text: 'One more report, {name}. One more report, and then you can go home…' },
  { kind: 'line', scene: 'office-night', who: 'narrator', text: 'Then your phone buzzes on the desk. It is Grandpa.', phone: 'ring' },
  { kind: 'line', scene: 'office-night', who: 'grandpa', text: '{name}! Are you still at that office? It is nearly seven o’clock!', phone: 'call' },
  { kind: 'line', scene: 'office-night', who: 'grandpa', text: 'Listen, kiddo. The doctor says my back cannot take another year of standing in the truck.', phone: 'call' },
  { kind: 'line', scene: 'office-night', who: 'grandpa', text: 'Query Truck has served coffee in this city for forty years. I do not want to sell her to a stranger.', phone: 'call' },
  {
    kind: 'choice',
    scene: 'office-night',
    who: 'grandpa',
    phone: 'call',
    text: 'So I am asking you. Leave the nine-to-five, and take over the family business?',
    replies: [
      { label: 'Me? I cannot even make coffee!', answer: 'Ha! The recipes are all written down. What the truck really needs is someone who is good with numbers. That is you.' },
      { label: 'Grandpa… are you sure?', answer: 'I have never been more sure. You were the one doing sums on my receipts when you were seven.' },
      { label: 'Let me sleep on it.', answer: 'Sleep on it, then. But I already know what you will say.' },
    ],
  },
  { kind: 'line', scene: 'office-morning', who: 'narrator', text: 'The next morning, you print one last page: your resignation letter.', inspect: 'letter' },
  { kind: 'line', scene: 'office-morning', who: 'you', text: 'Goodbye, grey spreadsheet. Goodbye, Monday meetings.' },
  { kind: 'line', scene: 'office-morning', who: 'narrator', text: 'You pack your things in a box and walk out at ten past nine. It feels strange. It feels good.' },
  { kind: 'line', scene: 'garage', who: 'grandpa', stage: 'greet', text: 'There you are, {name}! Come in, come in!' },
  { kind: 'line', scene: 'garage', who: 'grandpa', stage: 'greet', text: 'Let me look at you. Thin as a rail! You work too hard, kiddo. Come, I have something to show you.' },
  { kind: 'line', scene: 'garage', who: 'grandpa', stage: 'present', look: 'truck', text: 'Welcome to the garage. And there she is: Query Truck.' },
  { kind: 'line', scene: 'garage', who: 'grandpa', stage: 'present', look: 'truck', text: 'She is old and a little dusty, but she starts every single morning.' },
  { kind: 'line', scene: 'garage', who: 'grandpa', stage: 'present', text: 'No papers to sign and nothing to pay. She is yours now, {name}. The keys are already in her.' },
  { kind: 'line', scene: 'garage', who: 'you', stage: 'present', look: 'truck', text: 'Thank you, Grandpa. I will take good care of her.' },
  { kind: 'line', scene: 'garage', who: 'grandpa', stage: 'free', look: 'free', hint: 'look', text: 'Go on, have a look around if you like. Take a minute, or do not, it is up to you. I am in no hurry.' },
  { kind: 'line', scene: 'garage', who: 'grandpa', stage: 'door', look: 'door', text: 'Ah, that will be him now. Right on time, as always.' },
  { kind: 'line', scene: 'garage', who: 'grandpa', stage: 'meet', look: 'manager', text: 'Meet The Manager. He has kept the books of this business with me for twenty years.' },
  { kind: 'line', scene: 'garage', who: 'manager', stage: 'meet', text: 'So you are {name}! At last. Your grandfather never stops talking about you. Welcome aboard.' },
  { kind: 'line', scene: 'garage', who: 'manager', stage: 'meet', text: 'I have looked after this old business for twenty years, and I would like to keep it going for twenty more.' },
  { kind: 'line', scene: 'garage', who: 'manager', stage: 'meet', text: 'So, to the point. Every sale goes into the database. When I knock on the back door, I want answers. In SQL.' },
  { kind: 'line', scene: 'garage', who: 'manager', stage: 'meet', text: 'Not roughly, not tomorrow. Exactly, and now. Feelings are lovely, {name}. Numbers pay the rent.' },
  { kind: 'line', scene: 'garage', who: 'grandpa', stage: 'meet', text: 'Do not mind him. He is harder on numbers than on people. Mostly.' },
  { kind: 'line', scene: 'garage', who: 'grandpa', stage: 'meet', text: 'Every day you park somewhere new in the city. Go on, get in. Your first customers are waiting!' },
];

export const STORY: Record<'en' | 'id', StoryBeat[]> = { en: STORY_EN, id: STORY_ID };

/** Where the story carries on after Skip: the name, if it has not been given yet, otherwise the end. */
export function skipTarget(beats: StoryBeat[], index: number, named: boolean): number {
  const nameAt = beats.findIndex((b) => b.kind === 'name');
  if (!named && nameAt > index) return nameAt;
  return beats.length;
}
