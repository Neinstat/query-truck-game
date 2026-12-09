import type { Params, TemplateText } from '../../templates';

/** Indonesian text for the Week 1 order templates (SQL, table and column names stay in English). */
const KOLOM: Record<string, string> = {
  name: 'nama',
  category: 'kategori',
  price: 'harga',
  cost: 'biaya',
  description: 'deskripsi',
  item_id: 'nomor item',
  ingredient: 'bahan',
  amount: 'jumlah',
  unit: 'satuan',
  product: 'produk',
  delivery_time: 'jam pengiriman',
};
const kata = (columns: string | number) =>
  String(columns)
    .split(/,\s*/)
    .map((c) => KOLOM[c] ?? c)
    .join(', ')
    .replace(/, ([^,]*)$/, ' dan $1');
const kapital = (s: string) => s.replace(/^./, (c) => c.toUpperCase());
const say = (...f: ((w: string) => string)[]) => f.map((g) => (p: Params) => g(kata(p.columns)));

const everything = (table: string, title: string, lines: TemplateText['lines'], success: string): TemplateText => ({
  title: () => title,
  lines,
  task: () => `Tampilkan semua kolom dari setiap baris di tabel ${table}.`,
  hints: [
    () => `Kamu ingin seluruh tabel ${table}, tanpa ada yang dilewatkan.`,
    () => 'SELECT, lalu * untuk "semua kolom", lalu FROM dan nama tabelnya.',
    () => 'SELECT * FROM …, tabel yang mana? Lihat tabel-tabel di database (B).',
  ],
  success: () => success,
});

const columns = (table: string, single: boolean, lines: TemplateText['lines'], success: string): TemplateText => ({
  title: (p) => (single ? `Cuma ${kata(p.columns)}` : kapital(kata(p.columns))),
  lines,
  task: (p) => `Tampilkan hanya ${single ? 'kolom' : 'kolom-kolom'} ${p.columns} dari tabel ${table}.`,
  hints: [
    () => (single ? 'Hanya satu kolom, bukan seluruh tabel.' : 'Hanya kolom-kolom ini, bukan seluruh tabel.'),
    () => (single ? 'Taruh nama kolom tepat setelah SELECT, sebagai ganti *.' : 'Tulis nama-nama kolom setelah SELECT, dengan koma di antaranya.'),
    (p) => `SELECT ${p.columns} FROM …;`,
  ],
  success: () => success,
});

export const WEEK1_TEMPLATES_ID: Record<string, TemplateText> = {
  'menu-all': everything(
    'menu_items',
    'Seluruh Menu',
    [
      () => 'Aku baru di kota ini. Boleh lihat semua yang ada di papan menu, lengkap dengan detailnya?',
      () => 'Tunjukkan seluruh menunya, semua kolom. Aku suka tahu persis apa yang kupesan.',
    ],
    'Wah, detail sekali. Aku pesan satu flat white!',
  ),
  'recipes-all': everything(
    'recipes',
    'Binder Resep',
    [
      () => 'Aku penasaran bagaimana semuanya dibuat. Boleh lihat seluruh binder resepnya?',
      () => 'Sepupuku mau buka food truck. Boleh aku lihat semua resep yang kamu catat?',
    ],
    'Banyak sekali mentega! Tidak akan kuceritakan ke sepupuku.',
  ),
  'suppliers-all': everything(
    'suppliers',
    'Siapa Pemasok Kita?',
    [
      () => 'Hari ini aku belum terlalu lapar, tapi aku penasaran: produk apa saja yang dipasok pemasokmu? Boleh lihat seluruh daftarnya?',
      () => 'Aku punya toko kecil di dekat sini dan selalu cari pemasok baru. Boleh tunjukkan semua yang kamu tahu soal pemasokmu?',
    ],
    'Menarik. Mungkin kita bisa bertukar tips.',
  ),
  'menu-column': columns(
    'menu_items',
    true,
    say(
      (w) => `Hmm, aku masih bingung mau pesan apa. Kolom sebanyak itu bikin kepalaku penat. Boleh lihat ${w}-nya saja?`,
      (w) => `Semuanya kelihatan enak! Sebelum memilih, boleh tunjukkan ${w} dari yang kamu jual saja?`,
    ),
    'Jauh lebih enak dibaca. Terima kasih!',
  ),
  'recipe-column': columns(
    'recipes',
    true,
    say(
      (w) => `Aku lagi belajar masak di rumah dan yang kucari ${w}-nya. Bisa tunjukkan itu saja dari resepmu?`,
      (w) => `Sambil menunggu, aku penasaran satu hal: ${w} di binder resepmu. Satu kolom itu saja, kalau tidak merepotkan?`,
    ),
    'Persis yang ingin kulihat.',
  ),
  'supplier-column': columns(
    'suppliers',
    true,
    say(
      (w) => `Tanya iseng sambil di sini: apa saja ${w} di daftar pemasokmu? Kolom itu saja sudah cukup.`,
      (w) => `Hari ini waktuku mepet, tapi aku ingin tahu ${w} para pemasokmu. Bisa tunjukkan itu saja?`,
    ),
    'Singkat dan jelas. Makasih!',
  ),
  'menu-columns': columns(
    'menu_items',
    false,
    say(
      (w) => `Wanginya enak sekali! Boleh lihat ${w} di menu, berdampingan? Kolom-kolom itu saja.`,
      (w) => `Aku mau membandingkan dulu sebelum memesan. Bisa tunjukkan ${w} dari setiap menu?`,
    ),
    'Tabel kecil yang rapi. Sempurna.',
  ),
  'recipe-columns': columns(
    'recipes',
    false,
    say(
      (w) => `Aku sedang mencatat beberapa resep untuk temanku. Dari binder-mu aku cuma butuh ${w}. Boleh?`,
      (w) => `Kamu kelihatan santai sekali membuatnya! Bisa daftarkan ${w} dari resep-resepmu untukku?`,
    ),
    'Sekarang aku bisa masak sendiri di rumah.',
  ),
  'supplier-columns': columns(
    'suppliers',
    false,
    say(
      (w) => `Aku sedang menyusun daftar pemasok lokal yang bagus. Boleh bagi ${w} para pemasokmu?`,
      (w) => `Hari ini aku tidak beli apa-apa, cuma penasaran siapa yang memasok truk-mu. Boleh lihat ${w} dari daftar pemasokmu?`,
    ),
    'Terima kasih, langsung masuk catatanku.',
  ),
};
