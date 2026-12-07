import type { HelpText, HelpTopic } from '../../help';

/** Kartu bantuan dalam Bahasa Indonesia (bentuknya sama dengan help.ts; nama tabel, kolom, dan SQL tetap bahasa Inggris). */
export const HELP_ID: Record<HelpTopic, HelpText> = {
  truck: {
    icon: '🚚',
    title: 'Truk: apa itu apa',
    intro: 'Setiap benda di truk menyimpan tabel datanya sendiri. Arahkan titik ke benda lalu tekan E untuk membukanya.',
    items: [
      { head: 'Tablet', text: 'Penjualan hari ini dan menu (sales, menu_items). Kebanyakan pelanggan dijawab di sini.' },
      { head: 'Kulkas', text: 'inventory: stok apa yang ada dan kapan dikirim.' },
      { head: 'Rak stok', text: 'suppliers: siapa menjual apa, dan berapa harganya.' },
      { head: 'Rak resep', text: 'recipes dengan menu_items: bahan apa membuat tiap menu.' },
      { head: 'Papan menu', text: 'hanya menu_items: nama, harga, dan kategori.' },
      { head: 'Komputer', text: 'Seluruh database di satu tempat (tombol B). Benda lain hanya menampilkan tabelnya sendiri.' },
      { head: 'Telepon, kalender, papan lencana', text: 'Toko truk, hari-harimu yang sudah selesai, dan lencanamu.' },
      { head: 'Pintu belakang', text: 'Pertanyaan bisnis dari Manajer: lebih panjang dari pelanggan biasa, dan bayarannya dua kali lipat. Dia bisa menunggu.' },
      { head: 'Tombol', text: 'E pakai · L Data Lens · B database · G petunjuk nyala atau mati · H bantuan ini · Esc menu.' },
    ],
  },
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
      { head: 'Cara kerja query ini', text: 'Setiap query dijelaskan baris demi baris, supaya kamu tahu fungsi tiap bagian.' },
      { head: 'Tidak ada yang dinilai', text: 'Tidak ada bayaran dan tidak ada yang disimpan. Coba-coba: ganti * dengan nama kolom, atau LIMIT 10 dengan LIMIT 3.' },
      { head: 'Beda dengan pesanan', text: 'Pesanan punya tugas dan pemeriksaan; di sini kamu mengajukan pertanyaanmu sendiri.' },
    ],
  },
  manager: {
    icon: '🧑‍💼',
    title: 'Kasus dari Manajer',
    intro: 'Pertanyaan bisnis, bukan pesanan pelanggan. Berpikirlah seperti analis: pertanyaan, metrik, pola, peluang, tindakan.',
    items: [
      { head: 'Langkah', text: 'Satu pertanyaan sekali jalan. Jalankan query, baca hasilnya, lalu pilih kesimpulanmu.' },
      { head: 'Bayaran lebih besar', text: 'Satu kasus membayar $2.00 per bintang, dua kali pesanan pelanggan.' },
      { head: 'Boleh menunggu', text: 'Layani pelanggan dulu kalau mau. Pilih Nanti saja atau Lewati obrolan saat dia mengetuk.' },
      { head: 'Beda dengan pesanan', text: 'Kamu boleh menjalankan beberapa query dan yang diperiksa adalah kesimpulanmu, bukan satu query tertentu.' },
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
    intro: 'Semua tabel dalam satu daftar: kolomnya, barisnya, dan benda yang menyimpannya.',
    items: [
      { head: 'Pilih tabel', text: 'Lihat kolom dan tipenya, serta contoh baris. Buka untuk menjalankan query padanya.' },
      { head: 'Bintang', text: 'Bintang menandai tabel yang dibutuhkan pesanan saat ini.' },
      { head: 'Beda dengan Data Lens', text: 'Lens (L) menampilkan tabel tiap benda di tempatnya berdiri; daftar ini menampilkan semuanya sekaligus.' },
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
