import type { TalkStage } from '../game/lot/lotRules';

/** What the player may answer, and what happens after it. */
export type LotReply = { label: string; answer: string; effect?: 'talked' | 'pay' };
export type LotTalk = { lines: string[]; replies: LotReply[] };

/**
 * The seller's talk, by stage (9.15b). `{name}` is the player's name. English first; Indonesian
 * in the same shape. Every line is plain talk: a man who has sold a hundred old trucks.
 */
export const LOT_TALK: Record<'en' | 'id', Record<TalkStage, LotTalk>> = {
  en: {
    greet: {
      lines: [
        'Hey, {name}! You are the one who called about the truck, right? Here she is.',
        'Fourteen years old, a little rough, but she starts every morning. Take your time and walk around her: kick the tyres, peek through the window.',
      ],
      replies: [
        { label: 'Okay, let me take a look.', answer: 'Of course. Walk all the way round her: front, back, left and right. I will be right here.', effect: 'talked' },
        { label: 'Is the price really fixed?', answer: 'Fixed, {name}. It is every coin of your savings, and honestly that is a fair deal. Go on, have a look.', effect: 'talked' },
      ],
    },
    browse: {
      lines: ['Still looking? Good. Do not rush.', 'Have you seen every side? Front, back, left and right.'],
      replies: [{ label: 'I will keep looking.', answer: 'Take your time. Check under the awning too.' }],
    },
    offer: {
      lines: [
        'Well, {name}? Seen enough?',
        'She is dirty and tired, I know. But every truck here starts that way. With your first customers you can fix her up: paint, a till, a menu board, even plants.',
        'All your savings, and she is yours.',
      ],
      replies: [
        { label: 'I will take it.', answer: 'You will not regret it! Keys are in the ignition. Good luck out there, {name}, and do not keep your Manager waiting.', effect: 'pay' },
        { label: 'Let me look one more time.', answer: 'No rush. I am not going anywhere.' },
      ],
    },
    sold: { lines: ['She is all yours, {name}.'], replies: [{ label: 'Thanks.', answer: 'Drive safe!' }] },
  },
  id: {
    greet: {
      lines: [
        'Hei, {name}! Kamu yang menelepon soal truk itu, kan? Ini dia.',
        'Umurnya empat belas tahun, agak kasar, tapi menyala setiap pagi. Santai saja, kelilingi truknya: tendang bannya, intip lewat jendelanya.',
      ],
      replies: [
        { label: 'Oke, aku lihat dulu.', answer: 'Silakan. Kelilingi seluruh truk: depan, belakang, kiri, dan kanan. Aku di sini saja.', effect: 'talked' },
        { label: 'Harganya benar-benar pas?', answer: 'Pas, {name}. Itu seluruh tabunganmu, dan jujur saja harganya wajar. Ayo, lihat-lihat dulu.', effect: 'talked' },
      ],
    },
    browse: {
      lines: ['Masih melihat-lihat? Bagus. Jangan buru-buru.', 'Sudah lihat semua sisi? Depan, belakang, kiri, dan kanan.'],
      replies: [{ label: 'Aku lanjut melihat.', answer: 'Santai saja. Periksa juga di bawah tenda.' }],
    },
    offer: {
      lines: [
        'Nah, {name}? Sudah cukup melihat?',
        'Dia kotor dan lelah, aku tahu. Tapi semua truk di sini mulai dari begitu. Dengan pelanggan pertamamu kamu bisa memperbaikinya: cat, mesin kasir, papan menu, bahkan tanaman.',
        'Seluruh tabunganmu, dan dia jadi milikmu.',
      ],
      replies: [
        { label: 'Aku ambil.', answer: 'Kamu tidak akan menyesal! Kuncinya sudah di kontak. Semoga sukses, {name}, dan jangan biarkan Manager-mu menunggu.', effect: 'pay' },
        { label: 'Aku lihat sekali lagi.', answer: 'Tidak usah buru-buru. Aku tidak ke mana-mana.' },
      ],
    },
    sold: { lines: ['Dia milikmu sekarang, {name}.'], replies: [{ label: 'Terima kasih.', answer: 'Hati-hati di jalan!' }] },
  },
};
