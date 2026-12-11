/**
 * The headline of each lesson (owner, 11 Dec 2026: a lesson must open with what it teaches, in a box, e.g. `SELECT *`, so the learner
 * sees at once what this is and what it is for). `syntax` is SQL and never translated; `purpose` is one plain sentence.
 */
import type { Lang } from '../feedback';
import type { ConceptId } from './concepts';

export type ConceptCard = { syntax: string; purpose: { en: string; id: string } };

export const CONCEPT_CARDS: Record<ConceptId, ConceptCard> = {
  'select-all': { syntax: 'SELECT *\nFROM table_name;', purpose: { en: 'See everything in a table: every column, every row.', id: 'Melihat semua isi tabel: semua kolom, semua baris.' } },
  'select-column': { syntax: 'SELECT column\nFROM table_name;', purpose: { en: 'Pick one column instead of the whole table.', id: 'Mengambil satu kolom saja, bukan seluruh tabel.' } },
  'select-columns': { syntax: 'SELECT col_1, col_2\nFROM table_name;', purpose: { en: 'Pick exactly the columns you need, in the order you want.', id: 'Memilih persis kolom yang dibutuhkan, dengan urutan yang kamu mau.' } },
  'where-compare': { syntax: 'WHERE price < 5\nWHERE price >= 5', purpose: { en: 'Keep only the rows where a number passes a test.', id: 'Hanya mengambil baris yang angkanya lolos satu syarat.' } },
  'where-text': { syntax: "WHERE category = 'tea'", purpose: { en: 'Keep only the rows that match a piece of text exactly.', id: 'Hanya mengambil baris yang teksnya persis sama.' } },
  and: { syntax: 'WHERE a = 1 AND b = 2', purpose: { en: 'Keep rows that pass two tests at once.', id: 'Mengambil baris yang lolos dua syarat sekaligus.' } },
  in: { syntax: "WHERE col IN ('a', 'b')", purpose: { en: 'Match any value from a short list, instead of many ORs.', id: 'Cocok dengan salah satu nilai di daftar, tanpa banyak OR.' } },
  like: { syntax: "WHERE name LIKE '%tea%'", purpose: { en: 'Find text by a pattern: % stands for any characters.', id: 'Mencari teks dengan pola: % mewakili karakter apa saja.' } },
  'is-null': { syntax: 'WHERE col IS NULL\nWHERE col IS NOT NULL', purpose: { en: 'Find rows where a value is missing (or present).', id: 'Mencari baris yang nilainya kosong (atau terisi).' } },
  'order-by': { syntax: 'ORDER BY price DESC', purpose: { en: 'Sort the result: small to big, or big to small with DESC.', id: 'Mengurutkan hasil: kecil ke besar, atau besar ke kecil dengan DESC.' } },
  limit: { syntax: 'ORDER BY price DESC\nLIMIT 3', purpose: { en: 'Keep only the first rows: the top 3, the cheapest 5…', id: 'Hanya mengambil baris-baris pertama: 3 teratas, 5 termurah…' } },
  distinct: { syntax: 'SELECT DISTINCT category', purpose: { en: 'List each value once, without repeats.', id: 'Menampilkan tiap nilai sekali saja, tanpa pengulangan.' } },
  alias: { syntax: 'price - cost AS margin', purpose: { en: 'Calculate a new column and give it a name.', id: 'Menghitung kolom baru dan memberinya nama.' } },
  'sort-nulls': { syntax: 'WHERE col IS NOT NULL\nORDER BY col DESC', purpose: { en: 'Sort without empty values jumping to the top.', id: 'Mengurutkan tanpa nilai kosong yang melompat ke atas.' } },
  count: { syntax: 'SELECT COUNT(*)', purpose: { en: 'Count how many rows there are.', id: 'Menghitung ada berapa baris.' } },
  sum: { syntax: 'SELECT SUM(quantity)', purpose: { en: 'Add up a column: totals and revenue.', id: 'Menjumlahkan satu kolom: total dan pendapatan.' } },
  'avg-round': { syntax: 'SELECT ROUND(AVG(price), 2)', purpose: { en: 'Find the average, tidied to 2 decimals.', id: 'Mencari rata-rata, dibulatkan 2 desimal.' } },
  'group-by': { syntax: 'SELECT channel, COUNT(*)\nGROUP BY channel', purpose: { en: 'One result row per group: sales per channel, per item…', id: 'Satu baris hasil per kelompok: penjualan per kanal, per menu…' } },
  having: { syntax: 'GROUP BY item_id\nHAVING SUM(quantity) > 300', purpose: { en: 'Keep only the groups that pass a test.', id: 'Hanya mengambil kelompok yang lolos satu syarat.' } },
  dates: { syntax: "DATE_TRUNC('month', sold_at)\nEXTRACT(DOW FROM sold_at)", purpose: { en: 'Group sales by month or by weekday.', id: 'Mengelompokkan penjualan per bulan atau per hari.' } },
  join: { syntax: 'FROM a\nJOIN b ON a.id = b.id', purpose: { en: 'Connect two tables through a column they share.', id: 'Menyambungkan dua tabel lewat kolom yang sama.' } },
  'left-join': { syntax: 'FROM a\nLEFT JOIN b ON a.id = b.id', purpose: { en: 'Keep every row of the first table, even with no match.', id: 'Menjaga semua baris tabel pertama, walau tidak ada pasangannya.' } },
  'join-group': { syntax: 'JOIN … ON …\nGROUP BY …', purpose: { en: 'Connect tables, then summarise per group.', id: 'Sambungkan tabel, lalu ringkas per kelompok.' } },
  regulars: { syntax: 'a JOIN b ON …\nJOIN c ON …', purpose: { en: 'Chain three tables together to answer one question.', id: 'Merangkai tiga tabel untuk menjawab satu pertanyaan.' } },
};

export const conceptCard = (concept: ConceptId, lang: Lang) => {
  const c = CONCEPT_CARDS[concept];
  return { syntax: c.syntax, purpose: lang === 'id' ? c.purpose.id : c.purpose.en };
};
