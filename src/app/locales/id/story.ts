import type { StoryBeat } from '../../storyScript';

/** Cerita pembuka dalam Bahasa Indonesia: urutan dan bentuknya sama persis dengan STORY_EN. */
export const STORY_ID: StoryBeat[] = [
  { kind: 'line', scene: 'office-night', who: 'narrator', text: 'Selasa, 18.42. Kantor sepi lagi. Semua orang sudah pulang, kecuali kamu.' },
  { kind: 'line', scene: 'office-night', who: 'narrator', text: 'Meja yang sama, spreadsheet abu-abu yang sama, sejak jam sembilan pagi. Seperti setiap hari.' },
  { kind: 'name', scene: 'office-night', who: 'narrator', text: 'Sebelum lanjut… siapa namamu?' },
  { kind: 'line', scene: 'office-night', who: 'you', text: 'Satu laporan lagi, {name}. Satu laporan lagi, terus bisa pulang…' },
  { kind: 'line', scene: 'office-night', who: 'narrator', text: 'Lalu ponselmu bergetar di meja. Dari Kakek.' },
  { kind: 'line', scene: 'office-night', who: 'grandpa', text: '{name}! Kamu masih di kantor? Ini sudah hampir jam tujuh!' },
  { kind: 'line', scene: 'office-night', who: 'grandpa', text: 'Dengar, Nak. Kata dokter, punggung Kakek sudah tidak kuat berdiri di truk setahun lagi.' },
  { kind: 'line', scene: 'office-night', who: 'grandpa', text: 'Query Truck sudah jualan kopi di kota ini empat puluh tahun. Kakek tidak mau menjualnya ke orang asing.' },
  {
    kind: 'choice',
    scene: 'office-night',
    who: 'grandpa',
    text: 'Jadi Kakek minta tolong. Tinggalkan kerja kantoranmu, dan teruskan usaha keluarga kita?',
    replies: [
      { label: 'Aku? Bikin kopi saja tidak bisa!', answer: 'Ha! Resepnya sudah ditulis semua. Yang truk ini butuhkan adalah orang yang jago angka. Itu kamu.' },
      { label: 'Kakek… yakin?', answer: 'Kakek tidak pernah seyakin ini. Dulu umur tujuh tahun kamu sudah menjumlah struk-struk Kakek.' },
      { label: 'Aku pikirkan dulu, ya.', answer: 'Pikirkan dulu, deh. Tapi Kakek sudah tahu jawabanmu.' },
    ],
  },
  { kind: 'line', scene: 'office-morning', who: 'narrator', text: 'Besok paginya, kamu mencetak satu halaman terakhir: surat pengunduran dirimu.' },
  { kind: 'line', scene: 'office-morning', who: 'you', text: 'Selamat tinggal, spreadsheet abu-abu. Selamat tinggal, rapat hari Senin.' },
  { kind: 'line', scene: 'office-morning', who: 'narrator', text: 'Kamu memasukkan barang-barangmu ke kardus dan keluar jam sembilan lewat sepuluh. Rasanya aneh. Tapi lega.' },
  { kind: 'line', scene: 'garage', who: 'grandpa', text: 'Nah, itu dia! Selamat datang di garasi. Dan itu dia: Query Truck.' },
  { kind: 'line', scene: 'garage', who: 'grandpa', text: 'Sudah tua dan agak berdebu, tapi mesinnya selalu menyala tiap pagi.' },
  { kind: 'line', scene: 'garage', who: 'grandpa', text: 'Tidak ada surat yang harus ditandatangani, tidak ada yang harus dibayar. Truk ini milikmu sekarang, {name}. Kuncinya sudah terpasang.' },
  { kind: 'line', scene: 'garage', who: 'you', text: 'Terima kasih, Kek. Aku akan merawatnya baik-baik.' },
  { kind: 'line', scene: 'garage', who: 'grandpa', text: 'Satu lagi. Kenalkan, ini The Manager. Dia sudah mengurus sisi bisnisnya bersama Kakek selama dua puluh tahun.' },
  { kind: 'line', scene: 'garage', who: 'manager', text: 'Jadi kamu {name}. Saya tidak peduli perasaan. Saya peduli angka.' },
  { kind: 'line', scene: 'garage', who: 'manager', text: 'Setiap penjualan masuk ke database. Kalau saya mengetuk pintu belakang, saya mau jawaban. Dalam SQL.' },
  { kind: 'line', scene: 'garage', who: 'grandpa', text: 'Jangan diambil hati. Dia lebih galak ke angka daripada ke orang. Biasanya.' },
  { kind: 'line', scene: 'garage', who: 'grandpa', text: 'Setiap hari kamu parkir di tempat baru di kota. Ayo, naik. Pelanggan pertamamu sudah menunggu!' },
];
