import type { HelpText, HelpTopic } from '../../help';

/** Kartu bantuan dalam Bahasa Indonesia (bentuknya sama dengan help.ts; nama tabel, kolom, dan SQL tetap bahasa Inggris). */
export const HELP_ID: Record<HelpTopic, HelpText> = {
  order: {
    icon: '📋',
    title: 'Tablet: menjawab pesanan',
    intro: 'Pelanggan di jendela mengajukan pertanyaan. Jawab dengan SQL di benda yang menyimpan datanya.',
    items: [
      { head: 'Tugasmu', text: 'Yang diminta pelanggan, dalam satu baris. Semua yang kamu tulis menjawabnya. Angkanya menunjukkan pelanggan ke berapa hari ini.' },
      { head: 'Tabel', text: 'Hanya tabel yang boleh dibaca benda ini, beserta kolomnya. Tombol di bawah tabel membuka deskripsi lengkap dan dua baris contoh.' },
      { head: 'Jawabanmu', text: 'Kartu kata untuk diketuk atau diseret (taruh di antara dua kartu untuk menyisipkan), lalu isi bagian kosong, lalu mengetik bebas seiring kamu makin mahir.' },
      { head: 'Run', text: 'Memeriksa jawabanmu. Bar hijau Correct! muncul di bawah kalau benar; serahkan pesanan untuk dibayar.' },
      { head: 'Petunjuk', text: 'Buntu? Satu petunjuk mengurangi satu bintang. Benar di percobaan pertama bernilai paling besar.' },
      { head: 'Beda dengan melihat-lihat', text: 'Pesanan ini dinilai dan dibayar dengan uang dan tip. Membuka benda tanpa pesanan adalah latihan bebas: tidak ada yang dinilai.' },
    ],
  },
  explore: {
    icon: '🔍',
    title: 'Melihat-lihat: latihan bebas',
    intro: 'Tidak ada pelanggan yang bertanya. Jalankan query apa saja pada tabel benda ini untuk melihat seperti apa datanya.',
    items: [
      { head: 'Tampilkan tabel', text: 'Tombolnya mengisi editor dengan query siap pakai untuk tabel itu.' },
      { head: 'Cara kerja query ini', text: 'Tombol ini menampilkan atau menyembunyikan tabel kecil yang menjelaskan tiap bagian query. Nyalakan saat belajar, matikan kalau tidak perlu. Pilihanmu diingat.' },
      { head: 'Tidak ada yang dinilai', text: 'Tidak ada bayaran dan tidak ada yang disimpan. Coba-coba: ganti * dengan nama kolom, atau LIMIT 10 dengan LIMIT 3.' },
      { head: 'Beda dengan pesanan', text: 'Pesanan punya tugas dan pemeriksaan; di sini kamu mengajukan pertanyaanmu sendiri.' },
    ],
  },
  manager: {
    icon: '🧑‍💼',
    title: 'Kasus dari Manajer',
    intro: 'Pertanyaan bisnis, bukan pesanan pelanggan. Berpikirlah seperti analis: apa yang perlu kuketahui, dan apa kata datanya?',
    items: [
      { head: 'Pertanyaan', text: 'Kasus ini punya beberapa pertanyaan. Kerjakan berurutan; tanda centang menunjukkan yang sudah selesai.' },
      { head: 'Pertanyaannya', text: 'Yang ditanyakan Manajer, dengan tujuan singkat di bawahnya.' },
      { head: 'Query-nya', text: 'Sebagian sudah ditulis untukmu. Isi bagian ___ agar sesuai dengan pertanyaan.' },
      { head: 'Run', text: 'Tekan Run lalu baca tabel hasil yang muncul di bawah.' },
      { head: 'Jawabanmu', text: 'Ketik atau pilih apa yang ditunjukkan hasilnya, lalu kirim. Buntu? Satu petunjuk mengurangi sebagian bintang.' },
      { head: 'Nanti saja, atau lewati', text: 'Jawaban benar membayar $6.00 dan 3 XP per bintang, enam kali pelanggan. Melewati kasus, atau membiarkannya mengetuk sampai tutup, memotong $5.00 dan 3 XP. Dia bisa menunggu: Nanti saja tidak ada biayanya.' },
    ],
  },
  shop: {
    icon: '🛒',
    title: 'Toko truk',
    intro: 'Belanjakan uangmu untuk upgrade. Truk berubah saat kamu membelinya.',
    items: [
      { head: 'Tab', text: 'Dalam adalah tempatmu bekerja setiap hari. Dapur dan Peralatan adalah perkakasnya. Luar adalah yang dilihat pelanggan.' },
      { head: 'Kartu', text: 'Tiap kartu punya gambar, fungsinya, tingkatnya (titik-titik), dan harganya. Titik merah di tab berarti ada yang bisa kamu beli di sana.' },
      { head: 'Beli atau Pasang', text: 'Membeli menyimpan barang untuk selamanya. Barang yang kamu punya bisa dipasang lagi, termasuk yang lebih lama.' },
      { head: 'Uangmu', text: 'Uangmu ada di pojok kiri atas, seperti biasa. Hari yang lebih baik dan pelanggan yang senang menghasilkan lebih banyak.' },
    ],
  },
  database: {
    icon: '🗄️',
    title: 'Database',
    intro: 'Semua tabel di satu papan, lengkap dengan kolom dan tipenya.',
    items: [
      { head: 'Papan', text: 'Seret untuk menggeser, pakai roda atau tombol + dan − untuk zoom, dan Pas untuk melihat semuanya.', selector: '.dbb-board' },
      { head: 'Bintang', text: 'Bintang dan kartu emas menandai tabel yang dibutuhkan pesanan saat ini.', selector: '.dbb-legend' },
      { head: 'Tabel', text: 'Klik tabel di daftar untuk melompat ke sana. Buka baris menampilkan barisnya dan memungkinkan menjalankan query.', selector: '.dbb-list' },
    ],
  },
  days: {
    icon: '📅',
    title: 'Hari-harimu',
    intro: 'Setiap hari yang sudah selesai, beserta hasilnya.',
    items: [
      { head: 'Latihan satu hari', text: 'Mainkan lagi hari yang sudah selesai. Latihan tidak membayar dan tidak menyimpan apa pun, jadi coba saja apa pun.' },
      { head: 'Minggu', text: 'Tiap minggu menambah ide SQL baru. Ide lama kembali saat kamu perlu berlatih.' },
    ],
  },
  badges: {
    icon: '🏅',
    title: 'Lencana',
    intro: 'Hadiah untuk hal-hal yang kamu lakukan di dalam game.',
    items: [
      { head: 'Lencana terkunci', text: 'Lencana yang redup menunjukkan apa yang harus dilakukan untuk mendapatkannya.' },
      { head: 'Easter egg', text: 'Beberapa lencana adalah rahasia. Coba query yang aneh.' },
    ],
  },
  map: {
    icon: '🗺️',
    title: 'Peta',
    intro: 'Pilih di mana truk parkir hari ini.',
    items: [
      { head: 'Bayaran', text: 'Tempat yang lebih ramai membayar lebih banyak untuk setiap pesanan. Acara kota menambahnya.' },
      { head: 'Tempat baru', text: 'Tempat lain terbuka seiring hari berjalan.' },
    ],
  },
};
