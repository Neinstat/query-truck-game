import type { CoachStepId, CoachText } from '../../coach';

/** Indonesian first-day coach (same steps and points as the English one). */
export const COACH_ID: Record<CoachStepId, CoachText> = {
  goal: {
    icon: '🎯',
    title: 'Tujuanmu',
    text: 'Layani pelanggan yang antre di jendela. Masing-masing bertanya: cari jawabannya dengan SQL lalu serahkan. Tunggu pelanggan pertama maju.',
  },
  aim: {
    icon: '👉',
    title: 'Pelanggan pertamamu',
    text: 'Baca pesanan di gelembung ucapan. Garis putih menunjukkan pelanggan, dan penanda di layar menunjukkan ke mana harus melihat. Arahkan titik ke benda yang ditandai, lalu tekan E. Tombol bohlam menyembunyikan petunjuk ini.',
  },
  lens: {
    icon: '🔍',
    title: 'Bingung tabel mana?',
    text: 'Tekan L untuk menyalakan Data Lens: tiap benda menampilkan tabelnya dan beberapa barisnya, dan tabel yang dibutuhkan pesanan ini diberi bintang ★. Tekan B untuk membuka seluruh database: semua tabel, kolom, dan barisnya. Tekan L lagi untuk kembali.',
  },
  rewards: {
    icon: '⭐',
    title: 'Pesanan pertama selesai!',
    text: 'Tiap pesanan membayarmu dua kali:',
    points: [
      '⭐ XP menaikkan levelmu.',
      '💵 Uang membeli upgrade truk (telepon di meja belakang, tekan E).',
      '📅 Tiap hari: pelanggan baru, tempat baru.',
    ],
  },
};
